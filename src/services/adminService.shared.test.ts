import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("../api/api", () => ({ default: { get: vi.fn() } }));

import api from "../api/api";
import { getAllAdmins } from "./adminService";

const get = vi.mocked(api.get);
const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  get.mockReset();
  get.mockImplementation(async () => ({ data: { data: [{ id: get.mock.calls.length }] } }));
});
afterEach(nextTask);

it("shares one GET /admin between calls made together (sidebar badge + page)", async () => {
  const [first, second] = await Promise.all([getAllAdmins(), getAllAdmins()]);
  expect(get).toHaveBeenCalledTimes(1);
  expect(get).toHaveBeenCalledWith("/admin");
  expect(second).toBe(first);
});

it("fetches again for a call made later, e.g. a reload after a change", async () => {
  const before = await getAllAdmins();
  await nextTask();
  const after = await getAllAdmins();
  expect(get).toHaveBeenCalledTimes(2);
  expect(after).not.toBe(before);
});

it("passes a failure to every caller that shared the request", async () => {
  get.mockRejectedValueOnce(new Error("offline"));
  const results = await Promise.allSettled([getAllAdmins(), getAllAdmins()]);
  expect(results.map((r) => r.status)).toEqual(["rejected", "rejected"]);
  expect(get).toHaveBeenCalledTimes(1);
  await nextTask();
  await expect(getAllAdmins()).resolves.toBeTruthy();
});
