import { beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import BranchViewOnlyBanner from "./BranchViewOnlyBanner";
import { useAuthStore } from "../../store/authStore";
// @ts-expect-error Existing JavaScript branch store has no TypeScript declaration.
import { isBranchViewOnly, useBranchScopeStore } from "../../store/branchScopeStore.js";

beforeEach(() => {
  cleanup();
  useAuthStore.setState({ role: "admin", userId: 10 });
  useBranchScopeStore.setState({ tenantId: 10, scope: null, writeEnabled: false });
});

describe("Branch view-only banner", () => {
  it("shows nothing on the Default branch", () => {
    const { container } = render(<BranchViewOnlyBanner />);
    expect(container.textContent).toBe("");
  });

  it("explains view-only mode on another branch and lets the admin switch editing on and off", () => {
    useBranchScopeStore.setState({ scope: 2 });
    render(<BranchViewOnlyBanner />);
    expect(screen.getByText(/view only, saving is blocked/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Make changes in selected branch" }));
    expect(isBranchViewOnly(useBranchScopeStore.getState(), 10)).toBe(false);
    expect(screen.getByText("You can make changes in the selected branch.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Back to view only" }));
    expect(isBranchViewOnly(useBranchScopeStore.getState(), 10)).toBe(true);
  });

  it("offers only the way back to Default for All Branches", () => {
    useBranchScopeStore.setState({ scope: "all" });
    render(<BranchViewOnlyBanner />);
    expect(screen.queryByRole("button", { name: "Make changes in selected branch" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Switch to Default branch" }));
    expect(useBranchScopeStore.getState().scope).toBeNull();
  });

  it("never shows for staff", () => {
    useAuthStore.setState({ role: "user", userId: 10 });
    useBranchScopeStore.setState({ scope: 2 });
    const { container } = render(<BranchViewOnlyBanner />);
    expect(container.textContent).toBe("");
  });
});
