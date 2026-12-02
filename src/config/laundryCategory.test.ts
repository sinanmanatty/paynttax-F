// LAUNDRY category switching (spec v5 sections 3, 4, 13.3) and the "no change for other
// categories" guarantees: T-CAT-08/09/10/12/14/17, R-SA-01.
import { describe, expect, it } from "vitest";
import { BUSINESS_CATEGORIES, CATEGORY_PERMISSIONS } from "../components/auth/roleGroups";
import { PERMISSIONS } from "../components/auth/permissions";
import { laundrySidebarConfig } from "./laundrySidebar";
import { isPathAllowedForCategory } from "./laundryNavigation";
import { sidebarConfig } from "./sidebar";

type Item = { name: string; path: string; children?: Item[] };
const flatten = (items: Item[]): Item[] => items.flatMap((i) => [i, ...flatten(i.children ?? [])]);

describe("LAUNDRY category", () => {
  it("is offered in the category list with its own preset", () => {
    expect(BUSINESS_CATEGORIES.map((c) => c.value)).toContain("LAUNDRY");
    const preset = CATEGORY_PERMISSIONS.LAUNDRY.flatMap((g) => g.permissions);
    expect(preset).toContain("LAUNDRY_ORDER");
    for (const blocked of ["POS", "BILLING", "PURCHASE", "INVENTORY", "KOT", "OFFER", "CREDIT_NOTE", "SUPPLIER"]) {
      expect(preset).not.toContain(blocked);
    }
  });

  it("keeps Full Access (SELECT_ALL) exactly as before: no Laundry permissions", () => {
    const fullAccess = CATEGORY_PERMISSIONS.SELECT_ALL.flatMap((g) => g.permissions);
    expect(fullAccess.some((p) => p.startsWith("LAUNDRY_"))).toBe(false);
    expect(fullAccess).toEqual(Object.values(PERMISSIONS).filter((p) => !p.startsWith("LAUNDRY_")));
  });

  it("existing category presets contain no Laundry permission", () => {
    for (const [category, groups] of Object.entries(CATEGORY_PERMISSIONS)) {
      if (category === "LAUNDRY") continue;
      expect(groups.flatMap((g) => g.permissions).some((p) => p.startsWith("LAUNDRY_"))).toBe(false);
    }
  });

  it("Laundry admin sidebar has the Laundry tree, cheque reports and no Supermarket menus", () => {
    const names = flatten(laundrySidebarConfig.admin as Item[]).map((i) => i.name);
    for (const expected of ["New Order", "Orders & Lookup", "Processing", "Ready & Handover", "Price List", "Cheque Register", "PDC Report", "Laundry Settings"]) {
      expect(names).toContain(expected);
    }
    for (const blocked of ["POS", "Sales", "Quotation", "Purchase", "Inventory", "KOT", "Credit Note", "Supplier", "Barcode Designer", "Offers & Combos"]) {
      expect(names).not.toContain(blocked);
    }
  });

  it("Laundry staff sidebar has no tenant-wide customer, receipt, accounting or ledger pages", () => {
    const paths = flatten(laundrySidebarConfig.user as Item[]).map((i) => i.path);
    for (const blocked of ["/creation/customer", "/accounting/receipt", "/accounting/payment", "/creation/ledger", "/report/day-book"]) {
      expect(paths).not.toContain(blocked);
    }
  });

  it("the existing sidebar has no Laundry entry for any other category", () => {
    for (const items of Object.values(sidebarConfig)) {
      expect(flatten(items as Item[]).some((i) => i.path.startsWith("/laundry"))).toBe(false);
    }
  });

  it("route gate: no-op for every other category, deny-by-default for LAUNDRY", () => {
    for (const category of [null, "GROCERY", "SUPERMARKET", "HYPERMARKET", "RESTAURANT", "CAFE", "BAKERY", "WHOLESALE", "PHARMACY", "SELECT_ALL"]) {
      for (const path of ["/billing/pos", "/inventory/purchase", "/kot-masters/tables", "/billing/credit-note", "/laundry/new"]) {
        expect(isPathAllowedForCategory(category, "admin", path)).toBe(true);
      }
    }
    for (const path of ["/billing/pos", "/billing", "/inventory/purchase", "/kot-masters/tables", "/billing/credit-note", "/creation/supplier", "/report/sales-report"]) {
      expect(isPathAllowedForCategory("LAUNDRY", "admin", path)).toBe(false);
    }
    for (const path of ["/laundry/new", "/laundry/orders/5", "/creation/customer", "/accounting/receipt", "/report/pdc-report", "/creation/tax-tax-models"]) {
      expect(isPathAllowedForCategory("LAUNDRY", "admin", path)).toBe(true);
    }
    expect(isPathAllowedForCategory("LAUNDRY", "user", "/creation/customer")).toBe(false);
    expect(isPathAllowedForCategory("LAUNDRY", "user", "/laundry/handover")).toBe(true);
  });
});

describe("General Settings for LAUNDRY (spec section 3.4)", async () => {
  const { SETTINGS_REGISTRY, isEntryVisible } = await import("../pages/settings/generalSettingsRegistry");
  const ctx = (businessCategory: string) => ({ role: "admin", permissions: ["ALL", "SETTINGS", "BARCODE", "LAUNDRY_SETTINGS", "DASHBOARD"], businessCategory }) as never;
  const ids = (category: string) => SETTINGS_REGISTRY.filter((e) => isEntryVisible(e, ctx(category))).map((e) => e.id);
  const hidden = ["barcode-designer", "allow-negative-stock", "expiry-sale-policy", "tracking-batch", "tracking-serial", "inventory-costing"];

  it("hides stock, tracking, costing and barcode designer, shows Laundry Settings", () => {
    const visible = ids("LAUNDRY");
    for (const id of hidden) expect(visible).not.toContain(id);
    expect(visible).toContain("laundry-settings");
  });

  it("other categories keep their entries and never see Laundry Settings", () => {
    for (const category of ["SUPERMARKET", "HYPERMARKET", "RESTAURANT", "GROCERY"]) {
      const visible = ids(category);
      expect(visible).not.toContain("laundry-settings");
      for (const id of hidden) {
        const entry = SETTINGS_REGISTRY.find((e) => e.id === id)!;
        expect(visible.includes(id)).toBe(isEntryVisible({ ...entry, excludeCategories: undefined }, ctx(category)));
      }
    }
  });
});

describe("Laundry sidebar: Customer under Creation", () => {
  it("has no top-level Customer item; Customer is the first Creation entry with the existing route", () => {
    const admin = laundrySidebarConfig.admin as Item[];
    expect(admin.map((i) => i.name)).not.toContain("Customers");
    expect(admin.map((i) => i.path)).not.toContain("/creation/customer");
    const creation = admin.find((i) => i.name === "Creation")!;
    expect(creation.children?.[0]).toMatchObject({ name: "Customer", path: "/creation/customer", permission: "CUSTOMER" });
  });
});

describe("Laundry Purchase removed (2026-12-01)", () => {
  it("no Laundry sidebar entry points at /laundry/purchase", () => {
    for (const items of Object.values(laundrySidebarConfig)) {
      const flat = flatten(items as Item[]);
      expect(flat.some((i) => i.path.startsWith("/laundry/purchase"))).toBe(false);
      expect(flat.map((i) => i.name)).not.toContain("Laundry Purchase");
    }
  });
});
