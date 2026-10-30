import { beforeEach, expect, it } from "vitest";
import api from "./api";
import { useAuthStore } from "../store/authStore";
import { useBranchScopeStore } from "../store/branchScopeStore";

const requestHeaders = async () => {
  const response = await api.post("/sale", {}, {
    adapter: async (config) => ({ data: null, status: 200, statusText: "OK", headers: {}, config }),
  });
  return response.config.headers;
};

const legacyReportHeaders = async (url = "/dashboard/admin/unassigned-legacy") => {
  const response = await api.get(url, {
    adapter: async (config) => ({ data: null, status: 200, statusText: "OK", headers: {}, config }),
  });
  return response.config.headers;
};

beforeEach(() => {
  useAuthStore.setState({ role: "admin", userId: 10 });
  useBranchScopeStore.setState({ tenantId: 10, scope: null });
});

it("never sends transaction branch context to the tenant-wide legacy report", async () => {
  useBranchScopeStore.getState().setScope(10, 7);
  expect((await legacyReportHeaders()).get("X-Transaction-Branch-Id")).toBeUndefined();
});

it("excludes legacy report URLs with a query, trailing slash, or same-origin absolute URL", async () => {
  useBranchScopeStore.getState().setScope(10, 7);
  const absoluteUrl = new URL(
    api.getUri({ url: "/dashboard/admin/unassigned-legacy" }),
    window.location.origin,
  ).href;
  for (const url of [
    "/dashboard/admin/unassigned-legacy?page=1",
    "/dashboard/admin/unassigned-legacy/",
    absoluteUrl,
  ]) {
    expect((await legacyReportHeaders(url)).get("X-Transaction-Branch-Id")).toBeUndefined();
  }
});

it("keeps branch context on a nearby endpoint", async () => {
  useBranchScopeStore.getState().setScope(10, 7);
  expect((await legacyReportHeaders("/dashboard/admin/unassigned-legacy-detail"))
    .get("X-Transaction-Branch-Id")).toBe("7");
});

it("sends only a selected Admin branch as transaction context", async () => {
  useBranchScopeStore.getState().setScope(10, 7);
  expect((await requestHeaders()).get("X-Transaction-Branch-Id")).toBe("7");
  useBranchScopeStore.getState().setScope(10, "all");
  expect((await requestHeaders()).get("X-Transaction-Branch-Id")).toBeUndefined();
  useBranchScopeStore.getState().setScope(10, 7);
  useAuthStore.setState({ role: "user" });
  expect((await requestHeaders()).get("X-Transaction-Branch-Id")).toBeUndefined();
});
