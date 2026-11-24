import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import ActionFooter from "./ActionFooter";
import { useAuthStore } from "../../store/authStore";
// @ts-expect-error Branch scope store is JavaScript.
import { useBranchScopeStore } from "../../store/branchScopeStore.js";

function renderFooter() {
  render(
    <ActionFooter grandTotal={10} onPrimary={vi.fn()} onSecondary={vi.fn()} onSaveDraft={vi.fn()} onTertiary={vi.fn()} />,
  );
  return {
    save: screen.getByRole("button", { name: "Save" }),
    print: screen.getByRole("button", { name: "Save & Print" }),
    draft: screen.getByRole("button", { name: "Save Draft" }),
    reset: screen.getByRole("button", { name: "Reset" }),
  };
}

beforeEach(() => {
  cleanup();
  useAuthStore.setState({ role: "admin", userId: 10 });
  useBranchScopeStore.setState({ tenantId: 10, scope: null });
});

describe("ActionFooter and the admin's branch", () => {
  it("lets the admin save in the Default branch and in All Branches", () => {
    for (const scope of [null, "all"]) {
      cleanup();
      useBranchScopeStore.setState({ scope });
      const { save, print, draft } = renderFooter();
      expect([save, print, draft].some((b) => (b as HTMLButtonElement).disabled)).toBe(false);
    }
  });

  it("disables saving while the admin has another branch selected", () => {
    useBranchScopeStore.setState({ scope: 2 });
    const { save, print, draft, reset } = renderFooter();
    for (const b of [save, print, draft]) {
      expect((b as HTMLButtonElement).disabled).toBe(true);
      expect(b.getAttribute("title")).toMatch(/sign in as a user of this branch/i);
    }
    expect((reset as HTMLButtonElement).disabled).toBe(false);
  });

  it("never disables saving for a branch user", () => {
    useAuthStore.setState({ role: "user", userId: 10 });
    useBranchScopeStore.setState({ scope: 2 });
    const { save } = renderFooter();
    expect((save as HTMLButtonElement).disabled).toBe(false);
  });
});
