// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import ModuleTabs from "../components/common/ModuleTabs";
import { getDefaultShortcuts } from "../services/dashboardShortcutsService";
import { useAuthStore } from "../store/authStore";
import type { SidebarItem } from "../types/sidebar";
import { sidebarConfig } from "./sidebar";

const paths = (items: SidebarItem[]): string[] => items.flatMap((item) => [item.path, ...paths(item.children ?? [])]);

afterEach(cleanup);

describe("Kitchen Display and Waiter Screen", () => {
  it.each(["admin", "user"])("are not in the side menu of the %s, whose KOT menu keeps the masters", (role) => {
    const all = paths(sidebarConfig[role]);
    expect(all).not.toContain("/kds");
    expect(all).not.toContain("/waiter");
    const kot = sidebarConfig[role].find((item) => item.name === "KOT");
    expect(kot?.children?.map((item) => item.name)).toEqual([
      "Order Type", "Charge Types", "Kitchen Master", "Kitchen Printers", "Floor Master", "Section Master", "Table Master",
      "Preparation Message Master", "Restaurant Menu",
    ]);
  });

  it("are not among the tabs over the KOT masters either", () => {
    useAuthStore.setState({ role: "admin", permissions: ["ALL"], businessCategory: "RESTAURANT" } as never);
    render(<MemoryRouter initialEntries={["/kot-masters/tables"]}><ModuleTabs type="kot" /></MemoryRouter>);
    expect(screen.getByText("Table Master")).toBeTruthy();
    expect(screen.queryByText("Kitchen Display")).toBeNull();
    expect(screen.queryByText("Waiter Screen")).toBeNull();
  });

  it("open from the dashboard of a restaurant", () => {
    expect(getDefaultShortcuts("RESTAURANT").map((item) => item.path)).toEqual(expect.arrayContaining(["/kds", "/waiter"]));
  });
});
