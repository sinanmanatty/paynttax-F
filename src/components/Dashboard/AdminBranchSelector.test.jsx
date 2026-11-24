import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import AdminBranchSelector from "./AdminBranchSelector";
import { useAuthStore } from "../../store/authStore";
import { isAdminBranchViewOnly, scopeForTenant, useBranchScopeStore } from "../../store/branchScopeStore";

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
  useBranchScopeStore.setState({ tenantId: null, scope: null });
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

  it("makes another branch view-only for the admin and keeps the Default branch editable", async () => {
    render(<AdminBranchSelector />);
    const select = await screen.findByLabelText("Dashboard branch");
    await screen.findByRole("option", { name: "Outlet" });

    expect(isAdminBranchViewOnly(useBranchScopeStore.getState(), 10)).toBe(false);
    fireEvent.change(select, { target: { value: "2" } });
    expect(isAdminBranchViewOnly(useBranchScopeStore.getState(), 10)).toBe(true);
    fireEvent.change(select, { target: { value: "default" } });
    expect(isAdminBranchViewOnly(useBranchScopeStore.getState(), 10)).toBe(false);
  });

  it("keeps All Branches editable: its new documents go to the Default branch", async () => {
    render(<AdminBranchSelector />);
    const select = await screen.findByLabelText("Dashboard branch");
    await screen.findByRole("option", { name: "Outlet" });
    fireEvent.change(select, { target: { value: "all" } });
    expect(isAdminBranchViewOnly(useBranchScopeStore.getState(), 10)).toBe(false);
  });

  it("treats the default branch picked by name as the Default branch, so it stays editable", async () => {
    render(<AdminBranchSelector />);
    const select = await screen.findByLabelText("Dashboard branch");
    await screen.findByRole("option", { name: "Outlet" });
    fireEvent.change(select, { target: { value: "1" } });
    expect(useBranchScopeStore.getState().scope).toBeNull();
    expect(isAdminBranchViewOnly(useBranchScopeStore.getState(), 10)).toBe(false);
    expect(select.value).toBe("default");
  });
});
