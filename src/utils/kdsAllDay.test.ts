import { describe, it, expect } from "vitest";
import { buildAllDaySummary } from "./kdsAllDay";

const line = (product_name: string, qty: number, line_status: string, unit = "Nos") => ({
  product_name,
  qty,
  unit,
  line_status,
});

describe("buildAllDaySummary", () => {
  it("sums the same dish across tickets", () => {
    const rows = buildAllDaySummary([
      { items: [line("Burger", 2, "pending")] },
      { items: [line("Burger", 3, "in_progress"), line("Fries", 1, "pending")] },
    ]);
    expect(rows[0]).toEqual({ name: "Burger", unit: "Nos", qty: 5, preparing: 3 });
    expect(rows[1].name).toBe("Fries");
  });

  it("ignores completed and cancelled lines", () => {
    expect(
      buildAllDaySummary([{ items: [line("Tea", 4, "completed"), line("Tea", 1, "cancelled")] }]),
    ).toEqual([]);
  });

  it("skips held tickets", () => {
    expect(buildAllDaySummary([{ is_held: true, items: [line("Soup", 2, "pending")] }])).toEqual([]);
  });

  it("keeps different units apart and is case-insensitive on name", () => {
    const rows = buildAllDaySummary([
      { items: [line("Juice", 1, "pending", "Glass"), line("juice", 2, "pending", "Glass"), line("Juice", 1, "pending", "Jug")] },
    ]);
    expect(rows.map((r) => [r.unit, r.qty])).toEqual([["Glass", 3], ["Jug", 1]]);
  });

  it("handles tickets with no items", () => {
    expect(buildAllDaySummary([{ items: null }, {}])).toEqual([]);
  });
});
