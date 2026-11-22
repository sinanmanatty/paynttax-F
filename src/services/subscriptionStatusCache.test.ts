import { beforeEach, describe, expect, it, vi } from "vitest";

const get = vi.fn();
vi.mock("../api/api", () => ({ default: { get: (...args: unknown[]) => get(...args) } }));

import {
  clearMySubscriptionCache,
  isMySubscriptionFresh,
  peekMySubscription,
  refreshMySubscription,
} from "./subscriptionService";

const trial = { state: "trial", read_only: false, days_left: 13, trial_days: 14 };

describe("subscription status cache", () => {
  beforeEach(() => {
    get.mockReset();
    get.mockResolvedValue({ data: { data: trial } });
    clearMySubscriptionCache();
    localStorage.setItem("token", "a");
  });

  it("serves the cached answer without a second request while fresh", async () => {
    await refreshMySubscription();
    await refreshMySubscription();
    expect(get).toHaveBeenCalledTimes(1);
    expect(peekMySubscription()).toEqual(trial);
    expect(isMySubscriptionFresh()).toBe(true);
  });

  it("shares one request between simultaneous callers", async () => {
    await Promise.all([refreshMySubscription(), refreshMySubscription()]);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("force bypasses the cache", async () => {
    await refreshMySubscription();
    await refreshMySubscription(true);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it("never shows another login's status", async () => {
    await refreshMySubscription();
    localStorage.setItem("token", "b");
    expect(peekMySubscription()).toBeNull();
    expect(isMySubscriptionFresh()).toBe(false);
  });
});
