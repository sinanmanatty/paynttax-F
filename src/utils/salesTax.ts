// Quick item forms (Open Item "Save to menu", New Add-on) must link the item to a Tax Master entry, as Create Item does.
// An item with only a percentage bills the right total, but its tax goes to a generic ledger instead of the ones set up
// on the tax (CGST and SGST, say).
import { getAllTaxes } from "../services/creations/taxService";
import { getResponseList } from "./apiResponse";

export type SalesTax = { id: number; name: string; rate: number };

export async function loadSalesTaxes(): Promise<SalesTax[]> {
  const rows = getResponseList(await getAllTaxes({ status: "Active" })) as any[];
  return rows
    .filter((t) => (t.calculation_type ?? "percentage") === "percentage")
    .map((t) => ({ id: Number(t.id), name: String(t.tax_name ?? ""), rate: Number(t.sales_rate) || 0 }));
}

export const taxesAtRate = (taxes: SalesTax[], rate: number): SalesTax[] =>
  taxes.filter((t) => Math.abs(t.rate - rate) < 0.0001);

/** The price and tax fields of a new item sold at `excTax` before tax. */
export const itemPriceFields = (excTax: number, tax: SalesTax | null, round: (value: number) => number) => ({
  selling_price_exc_tax: excTax,
  selling_price_inc_tax: round(excTax * (1 + (tax?.rate ?? 0) / 100)),
  sale_tax_percent: tax?.rate ?? 0,
  default_sales_tax_id: tax?.id ?? null,
});
