import { describe, expect, it, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import ProtectedRoute from "./ProtectedRoute";
import { sidebarConfig } from "../config/sidebar";
import { useAuthStore } from "../store/authStore";
import ModuleTabs from "../components/common/ModuleTabs";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// D-04 (2026-11-30): Periodic Close is Admin-only for now (backend and frontend). Ordinary accounting
// users, even with JOURNAL or ACCOUNTS permission, neither see the tab nor reach the page.
const PATH = "/accounting/periodic-close";

const flatten = (items: any[]): any[] =>
  items.flatMap((i) => [i, ...(i.children ? flatten(i.children) : [])]);

const routeElementSource = () => {
  const src = readFileSync(resolve(__dirname, "AppRoutes.tsx"), "utf8");
  const block = src.slice(src.indexOf('path="/accounting/periodic-close"'));
  return block.slice(0, block.indexOf("<Route", 1));
};

// Same guard props as the /accounting/periodic-close route in AppRoutes.tsx (asserted below).
const renderRoute = () =>
  render(
    <MemoryRouter initialEntries={[PATH]}>
      <Routes>
        <Route path="/" element={<div>home</div>} />
        <Route path="/dashboard" element={<div>dashboard</div>} />
        <Route
          path={PATH}
          element={
            <ProtectedRoute allowedRoles={["admin"]} permission="JOURNAL">
              <div>periodic-close-page</div>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>,
  );

const renderAccountingTabs = () =>
  render(<MemoryRouter initialEntries={["/accounting/journal"]}><ModuleTabs type="accounting" /></MemoryRouter>);

describe("Periodic Inventory Close route access and navigation (Admin-only)", () => {
  beforeEach(() =>
    useAuthStore.setState({ role: null, permissions: [], staffRole: null } as any),
  );

  it("the route renders the Periodic Close page for admins only, not a redirect to Payment", () => {
    const element = routeElementSource();
    expect(element).toContain("<PeriodicInventoryClosePage />");
    expect(element).toContain('allowedRoles={["admin"]}');
    expect(element).not.toContain('"user"');
    expect(element).not.toContain("/accounting/payment");
  });

  it("blocks unauthenticated access", () => {
    renderRoute();
    expect(screen.queryByText("periodic-close-page")).toBeNull();
  });

  it.each([[["BILLING"]], [["JOURNAL"]], [["ACCOUNTS"]], [["JOURNAL", "ACCOUNTS"]]])(
    "blocks a staff user with permissions %j",
    (permissions) => {
      useAuthStore.setState({ role: "user", permissions } as any);
      renderRoute();
      expect(screen.queryByText("periodic-close-page")).toBeNull();
    },
  );

  it("allows an admin", () => {
    useAuthStore.setState({ role: "admin", permissions: ["ALL"] } as any);
    renderRoute();
    expect(screen.getByText("periodic-close-page")).toBeTruthy();
  });

  it("no sidebar lists Periodic Close (it is reached from the Accounting module tabs)", () => {
    const has = (k: string) => flatten(sidebarConfig[k]).some((i) => i.path === PATH);
    for (const role of Object.keys(sidebarConfig)) expect(has(role), role).toBe(false);
  });

  it("the Accounting module tabs link to Periodic Close for an admin", () => {
    useAuthStore.setState({ role: "admin", permissions: ["JOURNAL"] } as any);
    renderAccountingTabs();
    expect(screen.getByRole("link", { name: "Periodic Close" }).getAttribute("href")).toBe(PATH);
  });

  it("the Accounting module tabs hide Periodic Close from accounting staff", () => {
    useAuthStore.setState({ role: "user", permissions: ["JOURNAL", "ACCOUNTS"] } as any);
    renderAccountingTabs();
    expect(screen.queryAllByRole("link", { name: "Periodic Close" })).toHaveLength(0);
    expect(screen.getAllByRole("link", { name: "Journal" }).length).toBeGreaterThan(0);   // the staff user still sees Journal
  });
});
