import { beforeEach, describe, expect, it, vi } from "vitest";

// 2026-12-26: statements follow the admin's branch picker; staff send nothing and get their own branch.
const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("../../api/api", () => ({ default: api }));

import { getBalanceSheet, getDayBook, getTrialBalance } from "./reportsService";

beforeEach(() => {
  api.get.mockReset();
  api.get.mockResolvedValue({ data: { data: [] } });
});

const params = () => api.get.mock.calls[0][1].params;

describe("statement branch scope", () => {
  it("sends no branch when the caller is not the admin", async () => {
    await getDayBook({ from_date: "2026-12-26", to_date: "2026-12-26" });
    expect(params()).toEqual({ from_date: "2026-12-26", to_date: "2026-12-26" });
  });

  it("sends the admin's pick: the company, one branch or the default branch", async () => {
    await getTrialBalance({ from_date: "2026-12-01" }, "all");
    expect(params()).toMatchObject({ scope: "all" });
    api.get.mockClear();
    await getTrialBalance({ from_date: "2026-12-01" }, 5);
    expect(params()).toMatchObject({ branch_id: 5 });
    api.get.mockClear();
    await getBalanceSheet("2026-12-26", null);
    expect(params()).toMatchObject({ as_of: "2026-12-26", scope: "default" });
  });
});
