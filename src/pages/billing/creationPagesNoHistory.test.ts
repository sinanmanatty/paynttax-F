import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (rel: string) => readFileSync(resolve(__dirname, rel), "utf-8");

const pagesWithoutHistory = [
  "QuotationPage.tsx",
  "ProformaInvoicePage.tsx",
  "SalesOrderPage.tsx",
  "DeliveryNotePage.tsx",
  "../inventory/PurchaseOrderPage.tsx",
];

describe("document creation pages without embedded history", () => {
  it.each(pagesWithoutHistory)("%s does not render DocumentHistory", (file) => {
    const src = read(file);
    expect(src).not.toMatch(/<DocumentHistory\b/);
    expect(src).not.toMatch(/import DocumentHistory\b/);
  });

  it("PurchaseReturn.tsx does not render ReturnHistory", () => {
    const src = read("../inventory/PurchaseReturn.tsx");
    expect(src).not.toMatch(/<ReturnHistory\b/);
    expect(src).not.toMatch(/import ReturnHistory\b/);
  });

  it.each([
    "../accounting/PaymentPage.tsx",
    "../accounting/ReceiptPage.tsx",
    "../accounting/JournalPage.tsx",
    "../accounting/ContraVoucherPage.tsx",
  ])("%s does not render AccountingVoucherHistory", (file) => {
    const src = read(file);
    expect(src).not.toMatch(/<AccountingVoucherHistory\b/);
    expect(src).not.toMatch(/import AccountingVoucherHistory\b/);
  });

  it.each([
    "CreditNotePage.tsx",
    "../inventory/DebitNotePage.tsx",
  ])("%s does not render NoteVoucherHistory", (file) => {
    const src = read(file);
    expect(src).not.toMatch(/<NoteVoucherHistory\b/);
    expect(src).not.toMatch(/import NoteVoucherHistory\b/);
  });
});
