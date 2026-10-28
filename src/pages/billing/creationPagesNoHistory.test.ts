import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (rel: string) => readFileSync(resolve(__dirname, rel), "utf-8");

const pagesWithoutHistory = [
  "QuotationPage.tsx",
  "ProformaInvoicePage.tsx",
  "SalesOrderPage.tsx",
  "DeliveryNotePage.tsx",
];

describe("document creation pages without embedded history", () => {
  it.each(pagesWithoutHistory)("%s does not render DocumentHistory", (file) => {
    const src = read(file);
    expect(src).not.toMatch(/<DocumentHistory\b/);
    expect(src).not.toMatch(/import DocumentHistory\b/);
  });

  it("Purchase Order page keeps its history section", () => {
    expect(read("../inventory/PurchaseOrderPage.tsx")).toMatch(/<DocumentHistory kind="purchase_order"/);
  });
});
