import { beforeEach, expect, it } from "vitest";
import api from "../api/api";
import { useAuthStore } from "./authStore";
// @ts-expect-error Branch scope store is JavaScript, matching the existing frontend runtime.
import { useBranchScopeStore } from "./branchScopeStore.js";

beforeEach(() => {
  localStorage.clear();
  useAuthStore.getState().logout();
});

it("clears only authentication storage and stops attaching the old token", async () => {
  localStorage.setItem("paynttax-language", "hi");
  localStorage.setItem("token", "old-token");
  localStorage.setItem("user", JSON.stringify({ id: 7, email: "admin@example.test" }));
  useAuthStore.getState().login("Administrator", "administrator", ["ALL"], 7);
  useBranchScopeStore.getState().setScope(7, 3);

  useAuthStore.getState().logout();

  expect(localStorage.getItem("token")).toBeNull();
  expect(localStorage.getItem("user")).toBeNull();
  expect(localStorage.getItem("auth-storage")).toBeNull();
  expect(localStorage.getItem("paynttax:dashboard-branch-scope")).toBeNull();
  expect(localStorage.getItem("paynttax-language")).toBe("hi");
  expect(useAuthStore.getState()).toMatchObject({ user: null, userId: null, role: null, permissions: [] });
  expect(useBranchScopeStore.getState()).toMatchObject({ tenantId: null, scope: null });

  const response = await api.get("/profile/me", {
    adapter: async (config) => ({ data: null, status: 200, statusText: "OK", headers: {}, config }),
  });
  expect(response.config.headers.get("Authorization")).toBeUndefined();
});
