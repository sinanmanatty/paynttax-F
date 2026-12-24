import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import ProtectedRoute from "./ProtectedRoute";
import { sidebarConfig } from "../config/sidebar";
import { useAuthStore } from "../store/authStore";

const PATH = "/accounting/bank-reconciliation";

const flatten = (items: any[]): any[] =>
  items.flatMap((i) => [i, ...(i.children ? flatten(i.children) : [])]);

const renderRoute = () =>
  render(
    <MemoryRouter initialEntries={[PATH]}>
      <Routes>
        <Route path="/" element={<div>home</div>} />
        <Route path="/dashboard" element={<div>dashboard</div>} />
        <Route
          path={PATH}
          element={
            <ProtectedRoute allowedRoles={["admin"]} permission="BANK_RECONCILIATION">
              <div>bank-rec-page</div>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>,
  );

describe("Bank Reconciliation is admin-only on the frontend", () => {
  beforeEach(() => useAuthStore.setState({ role: null, permissions: [], staffRole: null } as any));
  // Unmounted here: React work left for after the file ends has no window any more and fails the whole run.
  afterEach(cleanup);

  it("blocks a staff user holding the permission (direct URL)", () => {
    useAuthStore.setState({ role: "user", permissions: ["BANK_RECONCILIATION"] } as any);
    renderRoute();
    expect(screen.queryByText("bank-rec-page")).toBeNull();
    // Still signed in: the start page, not the sign-in page.
    expect(screen.getByText("dashboard")).toBeTruthy();
  });

  it("sends a visitor who is not signed in to the sign-in page", () => {
    renderRoute();
    expect(screen.getByText("home")).toBeTruthy();
  });

  it("allows an admin", () => {
    useAuthStore.setState({ role: "admin", permissions: ["ALL"] } as any);
    renderRoute();
    expect(screen.getByText("bank-rec-page")).toBeTruthy();
  });

  it("sidebar: shown for admin, hidden for user", () => {
    const has = (k: string) => flatten(sidebarConfig[k]).some((i) => i.path === PATH);
    expect(has("admin")).toBe(true);
    expect(has("user")).toBe(false);
  });

  it("the accounting routes keep the real route admin-only", () => {
    const src = readFileSync(resolve(__dirname, "modules/accountingRoutes.tsx"), "utf8");
    const m = src.match(/path="\/accounting\/bank-reconciliation"[\s\S]*?<ProtectedRoute([^>]*)>/);
    expect(m?.[1]).toContain('allowedRoles={["admin"]}');
    expect(m?.[1]).not.toContain('"user"');
  });
});
