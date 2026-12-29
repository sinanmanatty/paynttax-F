import { afterEach, expect, it } from "vitest";
import { forceCurrencyForTests } from "./currency";
import { calcPreviewSalesInvoice } from "./marginPreview";
import { round4 } from "./taxCalculation";

afterEach(() => forceCurrencyForTests(null));

it("rounds the decimal value half up, not what the computer holds for it", () => {
  expect([1.60495, 1.60905, 2.00015, 0.06175, 377.38395].map(round4)).toEqual([1.605, 1.6091, 2.0002, 0.0618, 377.384]);
  expect([1.60494999, 0, -1.25, 123456789.12344].map(round4)).toEqual([1.6049, 0, -1.25, 123456789.1234]);
});

it("5% of any price in dinars is the server's figure", () => {
  const wrong: number[] = [];
  for (let fils = 1; fils < 100000; fils += 1) {
    if (round4(((fils / 1000) * 5) / 100) !== Math.floor((fils * 5 + 5) / 10) / 10000) wrong.push(fils);
  }
  expect(wrong).toEqual([]);
});

it("a bill in dinars ends on the same fils as the saved one", () => {
  forceCurrencyForTests("KWD");
  // What calc_sales_tax_item and calc_sales_invoice_totals of the server make of it. The till said 76.049.
  const line = (rate: number) => ({ product_id: null, qty: 1, rate, discount_pct: 0, tax_pct: 5 });
  const { totals } = calcPreviewSalesInvoice([line(32.021), line(40.407)], "exclusive", 0);
  expect([totals.tax_amount, totals.grand_total]).toEqual([3.6215, 76.05]);
});
