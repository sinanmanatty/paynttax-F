import { afterEach, expect, it } from "vitest";
import { usePosOrderStore } from "./posOrderStore";

afterEach(() => usePosOrderStore.getState().resetOrder());

it("keeps only unbilled KOT quantities and their saved unit", () => {
  usePosOrderStore.setState({ cart: [
    { line_key: "kot:1", product_id: 3, product_name: "Rice", qty: 2,
      unit: "Bag", sales_unit_id: 13, package_content_qty: "50", rate: 500,
      tax_pct: 0, discount_pct: 0, sentToKot: true, kot_item_id: 41 },
    { line_key: "kot:2", product_id: 3, product_name: "Rice", qty: 1,
      unit: "Bag", sales_unit_id: 13, package_content_qty: "100", rate: 1000,
      tax_pct: 0, discount_pct: 0, sentToKot: true, kot_item_id: 42 },
  ] });
  usePosOrderStore.getState().applyKotBilling([
    { id: 41, billed_qty: 1 }, { id: 42, billed_qty: 1 },
  ]);
  expect(usePosOrderStore.getState().cart).toMatchObject([
    { kot_item_id: 41, qty: 1, sales_unit_id: 13, package_content_qty: "50" },
  ]);
});
