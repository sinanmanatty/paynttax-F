import { describe, expect, it } from "vitest";
import { withDefaultPartyLabel } from "./printPartyLabel";

describe("withDefaultPartyLabel", () => {
  it.each(["purchase", "purchase_order", "purchase_return"])(
    "defaults %s to Supplier",
    (type) => {
      expect(withDefaultPartyLabel(type, { customerName: "x" })).toEqual({
        customerName: "x",
        partyLabel: "Supplier",
      });
    },
  );
  it.each(["invoice", "sales_return", "quotation", "sales_order", "delivery_note", "proforma_invoice", "service_invoice"])(
    "leaves sales document %s untouched (CUSTOMER)",
    (type) => {
      const data = { customerName: "x" };
      expect(withDefaultPartyLabel(type, data)).toBe(data);
    },
  );
  it("never overrides an explicit label and tolerates non-objects", () => {
    const data = { partyLabel: "Customer" as const };
    expect(withDefaultPartyLabel("purchase", data)).toBe(data);
    expect(withDefaultPartyLabel("purchase", null)).toBeNull();
    expect(withDefaultPartyLabel(null, { a: 1 })).toEqual({ a: 1 });
  });
});
