import { describe, expect, it } from "vitest";
import { FIXED_USER_ROLE_PRESETS } from "./userRoleGroups";
import { PERMISSIONS } from "./permissions";

// 2026-12-26: the Sales role could quote, order and deliver but never bill the customer.
describe("Sales role preset", () => {
  it("raises the sales invoice, and leaves the POS to the Cashier role", () => {
    expect(FIXED_USER_ROLE_PRESETS.SALES).toContain(PERMISSIONS.BILLING);
    expect(FIXED_USER_ROLE_PRESETS.SALES).not.toContain(PERMISSIONS.POS);
    expect(FIXED_USER_ROLE_PRESETS.CASHIER).toContain(PERMISSIONS.POS);
  });
});
