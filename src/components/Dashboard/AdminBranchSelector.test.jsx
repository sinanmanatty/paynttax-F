import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import AdminBranchSelector from "./AdminBranchSelector";
import { useAuthStore } from "../../store/authStore";
import { isBranchViewOnly, scopeForTenant, useBranchScopeStore } from "../../store/branchScopeStore";

const branches = vi.hoisted(() => ({ getAllBranches: vi.fn() }));
vi.mock("../../services/creations/branchService", () => branches);

beforeEach(() => {
  cleanup();
  branches.getAllBranches.mockReset();
  branches.getAllBranches.mockResolvedValue({ success: true, data: [
    { id: 1, name: "Main", status: "Active", is_default_branch: true },
    { id: 2, name: "Outlet", status: "Active" },
    { id: 3, name: "Closed", status: "Inactive" },
  ] });
  useAuthStore.setState({ role: "admin", userId: 10 });
  useBranchScopeStore.setState({ tenantId: null, scope: null, writeEnabled: false });
});

describe("Admin branch selector", () => {
  it("keeps report scope tenant-specific and excludes inactive branches", async () => {
    render(<AdminBranchSelector />);
    const select = await screen.findByLabelText("Dashboard branch");
    expect(await screen.findByRole("option", { name: "Outlet" })).toBeTruthy();
    expect(select.querySelector('option[value="3"]')).toBeNull();
    fireEvent.change(select, { target: { value: "2" } });
    expect(scopeForTenant(useBranchScopeStore.getState(), 10)).toBe(2);
    expect(scopeForTenant(useBranchScopeStore.getState(), 11)).toBeNull();
    fireEvent.change(select, { target: { value: "all" } });
    expect(scopeForTenant(useBranchScopeStore.getState(), 10)).toBe("all");
  });

  it("never shows selection to staff", () => {
    useAuthStore.setState({ role: "user", userId: 10 });
    render(<AdminBranchSelector />);
    expect(screen.queryByLabelText("Dashboard branch")).toBeNull();
    expect(branches.getAllBranches).not.toHaveBeenCalled();
  });

  it("is view-only on another branch until the admin turns on Make changes", async () => {
    render(<AdminBranchSelector />);
    const select = await screen.findByLabelText("Dashboard branch");
    await screen.findByRole("option", { name: "Outlet" });

    // Default branch stays editable and offers no switch.
    expect(isBranchViewOnly(useBranchScopeStore.getState(), 10)).toBe(false);
    expect(screen.queryByLabelText("Make changes in selected branch")).toBeNull();

    fireEvent.change(select, { target: { value: "2" } });
    expect(isBranchViewOnly(useBranchScopeStore.getState(), 10)).toBe(true);
    const toggle = screen.getByLabelText("Make changes in selected branch");
    fireEvent.click(toggle);
    expect(isBranchViewOnly(useBranchScopeStore.getState(), 10)).toBe(false);

    // Changing branch puts it back in view-only mode.
    fireEvent.change(select, { target: { value: "1" } });
    expect(useBranchScopeStore.getState().writeEnabled).toBe(false);
    expect(isBranchViewOnly(useBranchScopeStore.getState(), 10)).toBe(true);
  });

  it("keeps All Branches view-only with no switch to edit", async () => {
    render(<AdminBranchSelector />);
    const select = await screen.findByLabelText("Dashboard branch");
    await screen.findByRole("option", { name: "Outlet" });
    fireEvent.change(select, { target: { value: "all" } });
    expect(isBranchViewOnly(useBranchScopeStore.getState(), 10)).toBe(true);
    expect(screen.queryByLabelText("Make changes in selected branch")).toBeNull();
  });
});
