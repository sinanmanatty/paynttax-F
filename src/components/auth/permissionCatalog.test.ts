import { describe, expect, it } from "vitest";
import { HIDDEN_PERMISSIONS, buildDrawerGroups } from "./permissionCatalog";
import { sidebarConfig } from "../../config/sidebar";
import { hasPermission } from "../../utils/permissionAliases";

const groups = buildDrawerGroups([], { includeCatalog: true });
const groupOf = (key: string) => groups.find((g) => g.permissions.includes(key))?.label;

function collect(items: any[], out: Set<string>) {
  for (const item of items) {
    if (item.permission) out.add(item.permission);
    if (item.children) collect(item.children, out);
  }
}

describe("role drawer permission placement", () => {
  it("Purchase Report sits under Report, as in the sidebar", () => {
    expect(groupOf("PURCHASE_REPORT")).toBe("Report");
    expect(groupOf("PURCHASE_RETURN_REPORT")).toBe("Report");
  });

  it("pages removed from the menu are not offered as tickable roles", () => {
    expect(HIDDEN_PERMISSIONS.has("DEPARTMENTS")).toBe(true);
    expect(HIDDEN_PERMISSIONS.has("COUNTRIES")).toBe(true);
    expect(groupOf("DEPARTMENTS")).toBeUndefined();
    expect(groupOf("COUNTRIES")).toBeUndefined();
  });

  it("every sidebar permission can be granted from the drawer (directly or via alias)", () => {
    const used = new Set<string>();
    for (const role of ["admin", "user"] as const) collect((sidebarConfig as any)[role], used);
    const offered = new Set(groups.flatMap((g) => g.permissions));
    const missing = [...used].filter((p) => {
      if (offered.has(p) || HIDDEN_PERMISSIONS.has(p)) return false;
      // KOT section is category-gated: only presets grant these.
      if (["KOT", "KOT_MASTERS", "KDS_SCREEN", "WAITER_SCREEN"].includes(p)) return false;
      // Parent-only aliases (e.g. UNITS_CATEGORIES -> UNIT / CATEGORY)
      return !hasPermission([...offered], p);
    });
    expect(missing).toEqual([]);
  });
});
