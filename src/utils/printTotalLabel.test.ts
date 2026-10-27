import { describe, expect, it } from "vitest";
import { finalTotalLabel, hasFinancialBreakdown, totalLabelForPrintType, usesGrandTotalLabel, withDefaultTotalLabel } from "./printTotalLabel";
import { buildSavedNotePrintSnapshot, type SavedNote } from "./noteReprint";
import { buildSavedVoucherPrintSnapshot } from "./voucherReprint";
import type { AccountingVoucherRecord } from "../services/accounting/voucherService";

const base = { companyName: "Acme", companyAddress: "1 St", companyPhone: "9", trn: "T1", currencySymbol: "INR", country: "IN" };

describe("print type total labels", () => {
  it("labels sales and purchase returns", () => {
    expect(totalLabelForPrintType("sales_return")).toBe("Total Return Amount");
    expect(totalLabelForPrintType("purchase_return")).toBe("Total Return Amount");
  });

  it("leaves invoices, purchases, orders and unknown types neutral", () => {
    for (const t of ["invoice", "purchase", "quotation", "sales_order", "purchase_order", "delivery_note", "voucher", null, undefined]) {
      expect(totalLabelForPrintType(t as string)).toBeUndefined();
    }
  });

  it("withDefaultTotalLabel never overrides an explicit label and keeps the reference when unchanged", () => {
    const explicit = { totalLabel: "Credit Amount" };
    expect(withDefaultTotalLabel("sales_return", explicit)).toBe(explicit);
    const plain = { a: 1 };
    expect(withDefaultTotalLabel("invoice", plain)).toBe(plain);
    expect(withDefaultTotalLabel("purchase_return", { a: 1 })).toEqual({ a: 1, totalLabel: "Total Return Amount" });
  });

  it("credit and debit notes carry their own labels (they print as return types)", () => {
    const note: SavedNote = {
      id: 1, voucher_no: "CN-1", voucher_date: "2026-10-03", grand_total: 10, status: "posted",
      lines: [{ debit_credit: "Debit", ledger_name: "X", debit_amount: 10, credit_amount: 0 }],
    };
    expect(buildSavedNotePrintSnapshot("credit", note, base).totalLabel).toBe("Credit Amount");
    expect(buildSavedNotePrintSnapshot("debit", note, base).totalLabel).toBe("Debit Amount");
    const s = buildSavedNotePrintSnapshot("credit", note, base);
    expect(withDefaultTotalLabel("sales_return", s).totalLabel).toBe("Credit Amount");
  });

  it("receipt and payment vouchers are labelled; journal and contra stay neutral", () => {
    const v = (type: string) =>
      buildSavedVoucherPrintSnapshot(
        {
          id: 1, voucher_no: "V-1", voucher_type: type, voucher_date: "2026-10-15",
          grand_total: 50, status: "posted", lines: [],
        } as unknown as AccountingVoucherRecord,
        base,
        [],
      ) as { totalLabel?: string };
    expect(v("receipt").totalLabel).toBe("Amount Received");
    expect(v("payment").totalLabel).toBe("Amount Paid");
    expect(v("journal").totalLabel).toBeUndefined();
    expect(v("contra").totalLabel).toBeUndefined();
  });
});

describe("grand total labelling", () => {
  it("only the purchase print type opts in (invoice is shared with POS)", () => {
    expect(usesGrandTotalLabel("purchase")).toBe(true);
    for (const t of ["invoice", "sales_return", "purchase_return", "voucher", "quotation", null]) {
      expect(usesGrandTotalLabel(t as string)).toBe(false);
    }
    expect(withDefaultTotalLabel("purchase", { a: 1 })).toEqual({ a: 1, grandTotalLabel: true });
    const inv = { a: 1 };
    expect(withDefaultTotalLabel("invoice", inv)).toBe(inv);
  });

  it("an explicit grandTotalLabel is kept", () => {
    const d = { grandTotalLabel: false };
    expect(withDefaultTotalLabel("purchase", d)).toBe(d);
  });

  it("detects a breakdown from persisted values only", () => {
    expect(hasFinancialBreakdown({ subtotal: 100, taxAmount: 0, discount: 0, total: 100 })).toBe(false);
    expect(hasFinancialBreakdown({ subtotal: 100, taxAmount: 5, discount: 0, total: 105 })).toBe(true);
    expect(hasFinancialBreakdown({ subtotal: 100, taxAmount: 0, discount: 10, total: 90 })).toBe(true);
    expect(hasFinancialBreakdown({ subtotal: 100, taxAmount: 0, discount: 0, adjustment: -0.4, total: 99.6 })).toBe(true);
    expect(hasFinancialBreakdown({ subtotal: 100, taxAmount: 0, discount: 0, total: 100.5 })).toBe(true);
  });

  it("finalTotalLabel: Grand Total with a breakdown, Total without, explicit label wins", () => {
    const flat = { subtotal: 100, taxAmount: 0, discount: 0, total: 100, grandTotalLabel: true };
    const broken = { ...flat, taxAmount: 18, total: 118 };
    expect(finalTotalLabel(flat)).toBe("Total");
    expect(finalTotalLabel(broken)).toBe("Grand Total");
    expect(finalTotalLabel({ ...broken, grandTotalLabel: undefined })).toBe("Total");
    expect(finalTotalLabel({ ...broken, totalLabel: "Credit Amount" })).toBe("Credit Amount");
  });
});
