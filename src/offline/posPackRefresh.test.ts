// The POS pack is fetched whole only when it changed (2026-12-25): the kept version goes along, and an
// "unchanged" answer keeps the pack the POS already has.
import { beforeEach, describe, expect, it, vi } from "vitest";

const get = vi.fn();
vi.mock("../api/api", () => ({ default: { get: (...args: unknown[]) => get(...args) } }));
const kept = new Map<string, unknown>();
vi.mock("./offlineCopy", () => ({
  keepCopy: async (name: string, value: unknown) => { kept.set(name, value); },
  readCopy: async (name: string) => (kept.has(name) ? { value: kept.get(name), savedAt: "" } : undefined),
}));

import { readPosPack, refreshPosPack } from "./posPack";

const pack = (version: string, price: string) => ({ version, generated_at: "", company_now: "", timezone: null,
  product_prices: { "1": price }, list_prices: { enabled: false, groups: {}, customers: {}, walk_in: "walk_in" },
  offers: { campaigns: [], usage: [] } });

beforeEach(() => { kept.clear(); get.mockReset(); });

describe("POS pack refresh", () => {
  it("asks for the whole pack when none is kept, then sends its version", async () => {
    get.mockResolvedValueOnce({ data: { data: pack("v1", "10") } });
    await refreshPosPack();
    expect(get).toHaveBeenLastCalledWith("/offline/pos-pack", undefined);
    get.mockResolvedValueOnce({ data: { data: { unchanged: true, version: "v1" } } });
    await refreshPosPack();
    expect(get).toHaveBeenLastCalledWith("/offline/pos-pack", { params: { version: "v1" } });
    expect((await readPosPack())?.product_prices).toEqual({ "1": "10" });
  });

  it("keeps a changed pack", async () => {
    kept.set("pos-pack", pack("v1", "10"));
    get.mockResolvedValueOnce({ data: { data: pack("v2", "12") } });
    await refreshPosPack();
    expect((await readPosPack())?.version).toBe("v2");
    expect((await readPosPack())?.product_prices).toEqual({ "1": "12" });
  });
});
