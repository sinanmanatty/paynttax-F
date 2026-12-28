import { describe, expect, it } from "vitest";
import { documentStatusLabel } from "./documentBillingStatus";

describe("documentStatusLabel", () => {
  it("shows the bill a document was billed on", () => {
    expect(documentStatusLabel({ status: "posted", billing_status: "billed", billing_ref: "INV-0088" })).toBe("Billed on INV-0088");
    expect(documentStatusLabel({ status: "posted", billing_status: "billed" })).toBe("Billed");
  });

  it("shows partly billed, converted and open documents", () => {
    expect(documentStatusLabel({ status: "posted", billing_status: "partly_billed" })).toBe("Partly billed");
    expect(documentStatusLabel({ status: "posted", billing_status: "converted", billing_ref: "Sales Order SO-0002" }))
      .toBe("Converted to Sales Order SO-0002");
    expect(documentStatusLabel({ status: "draft", billing_status: "open" })).toBe("Open");
  });

  it("keeps the saved status of drafts, cancelled and rejected documents", () => {
    expect(documentStatusLabel({ status: "draft" })).toBe("Draft");
    expect(documentStatusLabel({ status: "advance_pending", billing_status: null })).toBe("Advance pending");
    expect(documentStatusLabel({ status: "" })).toBe("-");
  });
});
