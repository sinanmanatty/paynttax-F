import { describe, expect, it } from "vitest";
import { purchaseSubmenuItems, sidebarConfig } from "./sidebar";
import { hasPermission } from "../utils/permissionAliases";

// Staff flow test 2026-12-26: a cashier with Sales Return saw a "Purchase" group holding only the Returned goods tab.
const visible = (item: { permission?: string; anyPermission?: string[] }, permissions: string[]) =>
  hasPermission(permissions, item.permission) || !!item.anyPermission?.some((p) => hasPermission(permissions, p));

describe("Returned goods sits under Sales", () => {
  const cashier = ["POS", "BILLING", "SALES_RETURN"];

  it("shows a cashier no Purchase entry", () => {
    expect(purchaseSubmenuItems.filter((item) => visible(item, cashier)).map((item) => item.name)).toEqual([]);
  });

  it.each(["admin", "user"])("lists Returned Goods under Sales for %s", (role) => {
    const sales = (sidebarConfig[role] || []).find((item) => item.name === "Sales");
    const entry = sales?.children?.find((child) => child.name === "Returned Goods");
    expect(entry).toMatchObject({ path: "/billing/returned-goods", permission: "SALES_RETURN" });
    expect(visible(entry!, cashier)).toBe(true);
  });

  it("still opens the full page from Purchase for pricing staff", () => {
    const page = purchaseSubmenuItems.find((item) => item.name === "Units, Pricing & Returns")!;
    expect(visible(page, ["PRICE_LIST"])).toBe(true);
    expect(visible(page, ["INVENTORY"])).toBe(true);
  });
});
