// A4 templates: restaurant rows appear only when the snapshot carries them.
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import ClassicTemplate from "./ClassicTemplate";
import CompactTemplate from "./CompactTemplate";
import ModernTemplate from "./ModernTemplate";
import type { InvoiceTemplateProps } from "./invoiceTemplateTypes";

afterEach(cleanup);

const base: InvoiceTemplateProps = {
  companyName: "Spice Garden",
  companyAddress: "12 Beach Rd",
  companyPhone: "000",
  trn: "T1",
  currencySymbol: "INR",
  customerName: "Asha",
  customerAddress: "",
  customerPhone: "9",
  invoiceNo: "INV-1",
  invoiceDate: "2026-10-27",
  dueDate: "",
  paymentMode: "CASH",
  salesman: "",
  items: [{ name: "Burger", description: "", qty: 1, price: 100, tax: 5, total: 105 }],
  subtotal: 100,
  taxAmount: 5,
  discount: 0,
  total: 105,
  amountInWords: "",
  terms: "",
};

const restaurant: InvoiceTemplateProps = {
  ...base,
  orderTypeLabel: "Dine In",
  tableName: "T4",
  items: [
    { ...base.items[0], comboName: "Lunch Combo", discountAmount: 10 },
  ],
};

const dineWithCovers: InvoiceTemplateProps = { ...restaurant, coverCount: 4 };

const templates = { Classic: ClassicTemplate, Compact: CompactTemplate, Modern: ModernTemplate };

describe("A4 restaurant rows", () => {
  for (const [name, Tpl] of Object.entries(templates)) {
    it(`${name}: order type, table, combo and discount`, () => {
      const { container } = render(<Tpl {...restaurant} />);
      const t = container.textContent ?? "";
      expect(t).toContain("Order Type: Dine In");
      expect(t).toContain("Table: T4");
      expect(t).toContain("Combo: Lunch Combo");
      expect(t).toContain("Discount: -INR 10.00");
    });

    it(`${name}: covers only for dine-in with a positive count`, () => {
      const yes = render(<Tpl {...dineWithCovers} />);
      expect(yes.container.textContent).toContain("Covers: 4");
      yes.unmount();
      for (const extra of [{ coverCount: 0 }, { orderTypeLabel: "Takeaway" }, { orderTypeLabel: "Delivery" }]) {
        const r = render(<Tpl {...dineWithCovers} {...extra} />);
        expect(r.container.textContent).not.toContain("Covers:");
        r.unmount();
      }
    });

    it(`${name}: retail snapshot unchanged`, () => {
      const { container } = render(<Tpl {...base} />);
      const t = container.textContent ?? "";
      for (const l of ["Order Type", "Table:", "Token:", "Combo:", "Discount:"]) expect(t).not.toContain(l);
    });
  }
});
