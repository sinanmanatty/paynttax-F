import { describe, expect, it, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import ProtectedRoute from "./ProtectedRoute";
import { sidebarConfig } from "../config/sidebar";
import { useAuthStore } from "../store/authStore";

const PATH = "/accounting/periodic-close";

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
            <ProtectedRoute allowedRoles={["user", "admin"]} permission="JOURNAL">
              <div>periodic-close-page</div>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>,
  );

describe("Periodic Inventory Close route access and sidebar configuration", () => {
  beforeEach(() =>
    useAuthStore.setState({ role: null, permissions: [], staffRole: null } as any),
  );

  it("blocks unauthenticated access", () => {
    renderRoute();
    expect(screen.queryByText("periodic-close-page")).toBeNull();
  });

  it("blocks a staff user lacking JOURNAL permission", () => {
    useAuthStore.setState({ role: "user", permissions: ["BILLING"] } as any);
    renderRoute();
    expect(screen.queryByText("periodic-close-page")).toBeNull();
  });

  it("allows a staff user holding JOURNAL permission", () => {
    useAuthStore.setState({ role: "user", permissions: ["JOURNAL"] } as any);
    renderRoute();
    expect(screen.getByText("periodic-close-page")).toBeTruthy();
  });

  it("allows an admin", () => {
    useAuthStore.setState({ role: "admin", permissions: ["ALL"] } as any);
    renderRoute();
    expect(screen.getByText("periodic-close-page")).toBeTruthy();
  });

  it("no sidebar lists Periodic Close (removed from the Accounting UI; the route redirects to Payment)", () => {
    const has = (k: string) => flatten(sidebarConfig[k]).some((i) => i.path === PATH);
    for (const role of Object.keys(sidebarConfig)) expect(has(role), role).toBe(false);
  });
});
