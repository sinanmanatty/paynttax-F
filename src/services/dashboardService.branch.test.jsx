import { beforeEach, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("../api/api", () => ({ default: api }));
import { getAdminDashboard, getDashboardTrend, getUnassignedLegacyPurchaseSummary } from "./dashboardService";
import { getBranchReport, getPurchaseReport, getPurchaseReturnReport, getSalesReport, getSalesReturnReport } from "./reports/reportsService";

beforeEach(() => api.get.mockReset());

it("uses a report scope distinct from transaction branch routing", () => {
  getAdminDashboard(null);
  getAdminDashboard(7);
  getAdminDashboard("all");
  getDashboardTrend("month", 7);
  expect(api.get).toHaveBeenNthCalledWith(1, "/dashboard/admin", { params: {} });
  expect(api.get).toHaveBeenNthCalledWith(2, "/dashboard/admin", { params: { branch_id: 7 } });
  expect(api.get).toHaveBeenNthCalledWith(3, "/dashboard/admin", { params: { scope: "all" } });
  expect(api.get).toHaveBeenNthCalledWith(4, "/dashboard/admin/trend", { params: { range: "month", branch_id: 7 } });
});

it("requests the tenant-wide legacy report without branch parameters", () => {
  getUnassignedLegacyPurchaseSummary();
  expect(api.get).toHaveBeenCalledExactlyOnceWith("/dashboard/admin/unassigned-legacy");
});

it("sends selected and all-branch scopes to supported reports", async () => {
  api.get.mockResolvedValue({ data: { data: [] } });
  await getSalesReport(undefined, 7);
  await getPurchaseReport(undefined, "all");
  await getBranchReport(undefined, null);
  await getPurchaseReturnReport(undefined, 7);
  await getSalesReturnReport(undefined, "all");
  expect(api.get.mock.calls[0][1].params.branch_id).toBe(7);
  expect(api.get.mock.calls[1][1].params.scope).toBe("all");
  expect(api.get.mock.calls[2][1].params.scope).toBe("default");
  expect(api.get.mock.calls[3][1].params.branch_id).toBe(7);
  expect(api.get.mock.calls[4][1].params.scope).toBe("all");
});
