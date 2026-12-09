// searchPlatformAudit: the audit page's query to GET /platform/audit (AUD-06).
// Dates are sent with the timezone the audit times are shown in, so a date
// range covers the same days as on screen; getPlatformAudit (company detail
// page) keeps its old call and answer.
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("../api/api", () => ({ default: { get: vi.fn() } }));
vi.mock("../utils/tenant", () => ({ getTenantTimezone: vi.fn() }));

import api from "../api/api";
import { getTenantTimezone } from "../utils/tenant";
import { getPlatformAudit, searchPlatformAudit } from "./adminService";

const get = vi.mocked(api.get);
const tenantTz = vi.mocked(getTenantTimezone);
const row = { id: 9, action: "login" };

beforeEach(() => {
  get.mockReset();
  tenantTz.mockReset();
  tenantTz.mockReturnValue(null);
  get.mockResolvedValue({ data: { success: true, data: [row], total: 41, limit: 50, offset: 0 } });
});

it("asks for one page with only the filters that are set", async () => {
  const result = await searchPlatformAudit({ q: "   " });

  expect(get).toHaveBeenCalledWith("/platform/audit", { params: { limit: 50, offset: 0 } });
  expect(result).toEqual({ items: [row], total: 41, limit: 50, offset: 0 });
});

it("sends the filters, the paging and the display timezone with a date range", async () => {
  tenantTz.mockReturnValue("Asia/Dubai");

  await searchPlatformAudit({
    action: "login_failed", dateFrom: "2026-12-01", dateTo: "2026-12-04", q: "  seller ", limit: 50, offset: 100,
  });

  expect(get).toHaveBeenCalledWith("/platform/audit", {
    params: {
      action: "login_failed", date_from: "2026-12-01", date_to: "2026-12-04", tz: "Asia/Dubai",
      q: "seller", limit: 50, offset: 100,
    },
  });
});

it("falls back to the browser timezone when no tenant timezone is set", async () => {
  await searchPlatformAudit({ dateTo: "2026-12-04" });

  const params = get.mock.calls[0][1]?.params as Record<string, unknown>;
  expect(params.tz).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
  expect(params.date_to).toBe("2026-12-04");
});

it("counts the rows itself when an older server sends no total", async () => {
  get.mockResolvedValue({ data: { success: true, data: [row, row] } });

  expect(await searchPlatformAudit({ offset: 0 })).toEqual({ items: [row, row], total: 2, limit: 50, offset: 0 });
});

it("leaves the company detail page's getPlatformAudit unchanged", async () => {
  expect(await getPlatformAudit(3)).toEqual([row]);
  expect(get).toHaveBeenCalledWith("/platform/audit", { params: { admin_id: 3 } });
});
