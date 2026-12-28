import { describe, expect, it } from "vitest";
import { expoCards, type ExpoKot } from "./expoTickets";
import { byPriority, ticketFlags } from "./kdsTickets";

const kot = (id: number, over: Partial<ExpoKot> = {}, status = "pending"): ExpoKot => ({
  id, kot_no: `K${id}`, kot_date: `2026-12-28T10:0${id}:00Z`, table_id: id, table_name: `T${id}`, order_type_id: 1, order_type_name: null,
  narration: null, pos_order_id: null, refires: [],
  items: [{ id, product_name: "Dish", qty: 1, unit: "Nos", specification: null, line_status: status, kitchen_id: 1, kitchen_name: "Grill", requires_kitchen: true }],
  ...over,
});

describe("the pass", () => {
  it("shows complete cards first, then rush, then the oldest", () => {
    const cards = expoCards([kot(1), kot(2, { order_meta_json: { priority: "rush" } }), kot(3, {}, "completed")]);
    expect(cards.map((c) => c.key)).toEqual(["3", "2", "1"]);
  });
  it("is not complete while a refire is cooking, and ignores an undone one", () => {
    const refire = (status: string) => ({ id: 1, status }) as never;
    expect(expoCards([kot(1, { refires: [refire("pending")] }, "completed")])[0].ready).toBe(false);
    expect(expoCards([kot(1, { refires: [refire("cancelled")] }, "completed")])[0].ready).toBe(true);
  });
});

describe("ticket flags", () => {
  it("reads an allergy typed into a dish note, and ignores an unknown priority", () => {
    expect(ticketFlags({ items: [{ specification: "Nut allergy!" }], order_meta_json: { priority: "vip" } })).toEqual({ priority: null, allergy: "Nut allergy!" });
    expect(ticketFlags({ narration: "Birthday" })).toEqual({ priority: null, allergy: null });
  });
  it("keeps the order of equal tickets", () => {
    const t = (id: number, priority?: string) => ({ id, order_meta_json: { priority } });
    expect(byPriority([t(1), t(2, "priority"), t(3), t(4, "rush")]).map((x) => x.id)).toEqual([4, 2, 1, 3]);
  });
});
