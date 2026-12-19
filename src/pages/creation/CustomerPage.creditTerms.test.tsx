// D-02 (2026-11-30): Credit Limit, Credit Period and CRN were shown on the
// customer form but never sent to the API, so create/edit silently dropped them.
import { describe, expect, it, vi } from "vitest";

vi.mock("../../services/creations/customerService", () => ({
  getAllCustomers: vi.fn(),
  getCustomerSummary: vi.fn(),
  createCustomer: vi.fn(),
  updateCustomer: vi.fn(),
}));
vi.mock("../../services/creations/supplierService", () => ({ updateSupplier: vi.fn() }));
vi.mock("../laundry/LaundryCustomerHistory", () => ({ default: () => null }));

import { buildPayload } from "./CustomerPage";

describe("CustomerPage buildPayload credit terms", () => {
  it("sends credit limit, credit period and CRN from the form", () => {
    const p = buildPayload({ ledger_name: "Pearl", credit_limit: "5000.50", credit_period: "30", crn_number: " CRN-77 " });
    expect(p.credit_limit).toBe(5000.5);
    expect(p.credit_period).toBe(30);
    expect(p.crn_number).toBe("CRN-77");
  });

  it("keeps an explicit zero", () => {
    const p = buildPayload({ ledger_name: "Pearl", credit_limit: 0, credit_period: 0 });
    expect(p.credit_limit).toBe(0);
    expect(p.credit_period).toBe(0);
  });

  it("sends null for blank or missing values (not set)", () => {
    for (const f of [{ credit_limit: "", credit_period: " ", crn_number: "  " }, {}]) {
      const p = buildPayload({ ledger_name: "Pearl", ...f });
      expect(p.credit_limit).toBeNull();
      expect(p.credit_period).toBeNull();
      expect(p.crn_number).toBeNull();
      expect(p.price_list_id).toBeNull();
    }
  });

  it("sends numeric price_list_id when selected", () => {
    const p = buildPayload({ ledger_name: "Pearl", price_list_id: "4" });
    expect(p.price_list_id).toBe(4);
  });
});
