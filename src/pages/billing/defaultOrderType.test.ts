import { describe, expect, it } from "vitest";
import { pickDefaultOrderType } from "./defaultOrderType";

const take = { id: 1, order_mode: "Takeaway" };
const dine = { id: 2, order_mode: "Dine In" };

describe("pickDefaultOrderType", () => {
  it("fresh restaurant order defaults to Dine In, not the first type", () => {
    expect(pickDefaultOrderType({ current: null, orderTypes: [take, dine], activeRole: "RESTAURANT", activeKotCount: 0 })).toBe(dine);
  });
  it("fresh cafe order defaults to Takeaway", () => {
    expect(pickDefaultOrderType({ current: null, orderTypes: [dine, take], activeRole: "CAFE", activeKotCount: 0 })).toBe(take);
  });
  it("resumed legacy-null order is not re-defaulted", () => {
    expect(pickDefaultOrderType({ current: null, orderTypes: [take, dine], activeRole: "RESTAURANT", activeKotCount: 1 })).toBeNull();
  });
  it("never substitutes first type when wanted mode missing", () => {
    expect(pickDefaultOrderType({ current: null, orderTypes: [take], activeRole: "RESTAURANT", activeKotCount: 0 })).toBeNull();
  });
  it("keeps an existing selection", () => {
    expect(pickDefaultOrderType({ current: take, orderTypes: [take, dine], activeRole: "RESTAURANT", activeKotCount: 0 })).toBeNull();
  });
});

describe("pickDefaultOrderType compatibility", () => {
  it("matches mode case-insensitively (legacy 'dine in' rows)", () => {
    const legacy = { id: 9, order_mode: "dine in" };
    expect(pickDefaultOrderType({ current: null, orderTypes: [take, legacy], activeRole: "RESTAURANT", activeKotCount: 0 })).toBe(legacy);
  });
  it("Takeaway and Delivery rows are never chosen for a restaurant default", () => {
    const delivery = { id: 3, order_mode: "Delivery" };
    expect(pickDefaultOrderType({ current: null, orderTypes: [take, delivery], activeRole: "RESTAURANT", activeKotCount: 0 })).toBeNull();
  });
});
