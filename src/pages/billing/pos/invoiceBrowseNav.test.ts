import { describe, expect, it } from "vitest";
import { findInvoiceByQuery, mapInvoiceToCart, nextInvoiceStep, previousInvoiceStep } from "./invoiceBrowseNav";

const inv = (id: number, no: string) => ({ id, invoice_no: no }) as any;
const today = [inv(1, "INV-0001"), inv(2, "INV-0002"), inv(3, "INV-0003")];

describe("previousInvoiceStep", () => {
  it("says so when there are no invoices today", () => {
    expect(previousInvoiceStep([], null)).toEqual({ kind: "none", message: "No invoices found for today" });
  });
  it("starts at the newest invoice from a fresh draft", () => {
    expect(previousInvoiceStep(today, null)).toEqual({ kind: "load", id: 3 });
  });
  it("steps to the older invoice", () => {
    expect(previousInvoiceStep(today, 3)).toEqual({ kind: "load", id: 2 });
  });
  it("stops at the oldest invoice", () => {
    expect(previousInvoiceStep(today, 1)).toEqual({ kind: "none", message: "No older invoices today" });
  });
  it("stops when the browsed invoice is not in today's list", () => {
    expect(previousInvoiceStep(today, 99)).toEqual({ kind: "none", message: "No older invoices today" });
  });
});

describe("nextInvoiceStep", () => {
  it("does nothing on a fresh draft", () => {
    expect(nextInvoiceStep(today, null)).toEqual({ kind: "none" });
  });
  it("steps to the newer invoice", () => {
    expect(nextInvoiceStep(today, 1)).toEqual({ kind: "load", id: 2 });
  });
  it("returns to the draft past the newest invoice", () => {
    expect(nextInvoiceStep(today, 3)).toEqual({ kind: "exit" });
  });
  it("returns to the draft when the browsed invoice is unknown", () => {
    expect(nextInvoiceStep(today, 99)).toEqual({ kind: "exit" });
  });
});

describe("findInvoiceByQuery", () => {
  const older = [inv(10, "INV-0010"), inv(11, "SALE-5")];
  it("ignores an empty query", () => {
    expect(findInvoiceByQuery("  ", today, older)).toBeUndefined();
  });
  it("matches exact number ignoring case", () => {
    expect(findInvoiceByQuery("inv-0002", today, older)?.id).toBe(2);
  });
  it("finds an exact match in the older list", () => {
    expect(findInvoiceByQuery("SALE-5", today, older)?.id).toBe(11);
  });
  it("prefers an exact match over an earlier partial match", () => {
    expect(findInvoiceByQuery("INV-0010", [inv(5, "INV-00100")], older)?.id).toBe(10);
  });
  it("falls back to a partial match, today's list first", () => {
    expect(findInvoiceByQuery("0003", today, older)?.id).toBe(3);
    expect(findInvoiceByQuery("sale", today, older)?.id).toBe(11);
  });
  it("returns nothing when no invoice matches", () => {
    expect(findInvoiceByQuery("zzz", today, older)).toBeUndefined();
  });
});

describe("mapInvoiceToCart", () => {
  it("maps invoice items to cart lines with price and rate both set", () => {
    const cart = mapInvoiceToCart({
      items: [{ id: 7, product_id: 3, product_name: "Rice", unit: "Kg", qty: "2", rate: "10.5", discount_pct: "5", tax_pct: "18" }],
    } as any);
    expect(cart).toEqual([
      {
        id: 3, product_id: 3, name: "Rice", product_name: "Rice", unit: "Kg",
        qty: 2, price: 10.5, rate: 10.5, discount_pct: 5, tax_pct: 18,
        line_key: "3::none::7",
      },
    ]);
  });

  it("defaults unit to Nos and missing numbers to 0", () => {
    const [line] = mapInvoiceToCart({ items: [{ id: 1, product_id: null, product_name: "X" }] } as any);
    expect(line).toMatchObject({ unit: "Nos", qty: 0, rate: 0, discount_pct: 0, tax_pct: 0, line_key: "x::none::1" });
  });

  it("returns an empty cart when the invoice has no items", () => {
    expect(mapInvoiceToCart({} as any)).toEqual([]);
  });
});
