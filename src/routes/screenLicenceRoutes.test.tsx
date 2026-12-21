// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import ProtectedRoute from "./ProtectedRoute";
import { useAuthStore } from "../store/authStore";
import { CATEGORY_PERMISSIONS } from "../components/auth/roleGroups";
import { PERMISSIONS } from "../components/auth/permissions";

const renderAt = (path: string, permission: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/dashboard" element={<div>dashboard</div>} />
        <Route path="/kds" element={<ProtectedRoute allowedRoles={["user", "admin"]} permission={permission}><div>kds-page</div></ProtectedRoute>} />
        <Route path="/waiter" element={<ProtectedRoute allowedRoles={["user", "admin"]} permission={permission}><div>waiter-page</div></ProtectedRoute>} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => useAuthStore.setState({ role: null, permissions: [], staffRole: null, businessCategory: "RESTAURANT" } as any));

describe("kitchen display and waiter screen are per-company licences", () => {
  it("an admin without KDS_SCREEN cannot open /kds, with it can", () => {
    useAuthStore.setState({ role: "admin", permissions: ["KOT"], staffRole: "admin" } as any);
    renderAt("/kds", "KDS_SCREEN");
    expect(screen.queryByText("kds-page")).toBeNull();
    expect(screen.getByText("dashboard")).toBeTruthy();
  });

  it("an admin with KDS_SCREEN opens /kds", () => {
    useAuthStore.setState({ role: "admin", permissions: ["KOT", "KDS_SCREEN"], staffRole: "admin" } as any);
    renderAt("/kds", "KDS_SCREEN");
    expect(screen.getByText("kds-page")).toBeTruthy();
  });

  it("an admin without WAITER_SCREEN cannot open /waiter", () => {
    useAuthStore.setState({ role: "admin", permissions: ["KOT", "KDS_SCREEN"], staffRole: "admin" } as any);
    renderAt("/waiter", "WAITER_SCREEN");
    expect(screen.queryByText("waiter-page")).toBeNull();
  });

  it("a kitchen_staff or waiter session without the screen entry still lands on its own screen, no redirect loop", () => {
    useAuthStore.setState({ role: "user", permissions: ["KOT"], staffRole: "kitchen_staff" } as any);
    renderAt("/kds", "KDS_SCREEN");
    expect(screen.getByText("kds-page")).toBeTruthy();
    useAuthStore.setState({ role: "user", permissions: ["POS"], staffRole: "waiter" } as any);
    renderAt("/waiter", "WAITER_SCREEN");
    expect(screen.getByText("waiter-page")).toBeTruthy();
  });

  it("a kitchen_staff session does not get the waiter screen by that exemption", () => {
    useAuthStore.setState({ role: "user", permissions: ["KOT"], staffRole: "kitchen_staff" } as any);
    renderAt("/waiter", "WAITER_SCREEN");
    expect(screen.queryByText("waiter-page")).toBeNull();
  });

  it("the real routes carry the licence permissions", () => {
    const src = readFileSync(resolve(__dirname, "modules/laundryKitchenRoutes.tsx"), "utf8");
    expect(src).toMatch(/path="\/kds"[\s\S]*?permission="KDS_SCREEN"/);
    expect(src).toMatch(/path="\/waiter"[\s\S]*?permission="WAITER_SCREEN"/);
    expect(src).toMatch(/path="\/waiter\/order"[\s\S]*?permission="WAITER_SCREEN"/);
  });

  it("restaurant, cafe, bakery and full-access presets grant both, so new companies start with them ticked", () => {
    for (const category of ["RESTAURANT", "CAFE", "BAKERY", "SELECT_ALL"] as const) {
      const all = CATEGORY_PERMISSIONS[category].flatMap((g) => g.permissions);
      expect(all, category).toContain(PERMISSIONS.KDS_SCREEN);
      expect(all, category).toContain(PERMISSIONS.WAITER_SCREEN);
    }
    const grocery = CATEGORY_PERMISSIONS.GROCERY.flatMap((g) => g.permissions);
    expect(grocery).not.toContain(PERMISSIONS.KDS_SCREEN);
  });
});
