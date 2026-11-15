import { expect, it } from "vitest";
import { toPresetItems, toPurchaseReturnPayloadItems } from "./purchaseReturnLines";
import type { ReturnableItem } from "../../services/inventory/purchaseReturnService";

const line = (purchase_item_id: number, returnable_qty: number): ReturnableItem => ({
  purchase_item_id,
  batch_id: 9,
  product_id: 5,
  product_name: "Kitchen towel small",
  product_code: "TOWEL",
  purchased_qty: 30,
  already_returned_qty: 30 - returnable_qty,
  returnable_qty,
  unit: "Nos",
  rate: 12,
  tax_id: 7,
  tax_pct: 18,
});

it("preserves distinct source lines even when both lines contain the same product", () => {
  const rows = toPresetItems([line(51, 20), line(52, 10)]);
  expect(rows.map((row) => row.purchase_item_id)).toEqual([51, 52]);
  expect(rows.map((row) => row.qty)).toEqual([20, 10]);
  expect(rows[0]).toMatchObject({ batch_id: 9, tax_id: 7, tax_pct: 18 });
});

it("omits exhausted and serialized lines from quantity returns", () => {
  expect(toPresetItems([line(51, 0), { ...line(52, 3), tracking_mode: "imei" }])).toEqual([]);
});

it("normalizes exact decimal quantities returned as JSON strings for the numeric editor", () => {
  const source = { ...line(53, 0.125), returnable_qty: "0.125" } as unknown as ReturnableItem;
  expect(toPresetItems([source])[0]).toMatchObject({ qty: 0.125, initial_qty: 0.125 });
});

it("shows the frozen purchase unit and package content", () => {
  const row = toPresetItems([{
    ...line(54, 2), unit: "Bag", entered_unit_name: "Bag",
    conversion_factor: "50", package_content_qty: "50", base_unit_cost: "50",
  }])[0];
  expect(row.conversion_factor).toBe("50");
  expect(row.package_content_qty).toBe("50");
  expect(row.sub_label).toContain("1 Bag = 50 base units");
  expect(row.sub_label).toContain("Base cost 50");
});

it("exposes remaining base quantity without treating 25 KG as a fractional Bag", () => {
  const row = toPresetItems([{
    ...line(55, 0.75), unit: "Bag", entered_unit_id: 19, entered_unit_name: "Bag",
    base_unit_id: 12, base_unit_name: "Kilogram", conversion_factor: "100",
    package_content_qty: "100", returnable_base_qty: "75", already_returned_base_qty: "25",
    rate: 8000,
  }])[0];
  expect(row).toMatchObject({ qty: 0.75, returnable_base_qty: "75", base_unit_id: 12 });
  expect(row.sub_label).toContain("Remaining 75 Kilogram");
});

it("sends the selected return unit and entered quantity without a client base quantity", () => {
  const [item] = toPurchaseReturnPayloadItems([{
    purchase_item_id: 9, product_id: 3, product_name: "Rose Rice", product_code: "PO-0005",
    qty: 25, unit: "Kilogram", return_unit_id: 12, rate: 80,
    discount_pct: 0, tax_id: null, tax_pct: 0, components: [],
    base_qty: 25,
  } as any]);
  expect(item).toMatchObject({ purchase_item_id: 9, qty: 25, unit: "Kilogram", return_unit_id: 12, rate: 80 });
  expect(item).not.toHaveProperty("base_qty");
});
