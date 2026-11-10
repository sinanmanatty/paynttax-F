import { afterEach, describe, expect, it, vi } from "vitest";

const tz = vi.hoisted(() => ({ value: "Asia/Kolkata" as string | null }));
vi.mock("./tenant", () => ({ getTenantTimezone: () => tz.value }));

import { openingBalanceDatePayload, tenantToday } from "./timezoneFormat";
import { formatDisplayDate } from "./localDate";

afterEach(() => vi.useRealTimers());

describe("opening accounting dates", () => {
  it("tenantToday follows the company timezone, not UTC", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-09T20:00:00Z"));
    tz.value = "Asia/Kolkata";
    expect(tenantToday()).toBe("2026-11-10");
    tz.value = "America/New_York";
    expect(tenantToday()).toBe("2026-11-09");
  });

  it("sends opening_balance_date only for a non-zero balance with a date, as a plain calendar date", () => {
    expect(openingBalanceDatePayload({ opening_balance: 100, opening_balance_date: "2026-10-02" })).toBe("2026-10-02");
    expect(openingBalanceDatePayload({ opening_balance: 100, opening_balance_date: "2026-10-02T00:00:00Z" })).toBe("2026-10-02");
    expect(openingBalanceDatePayload({ opening_balance: 0, opening_balance_date: "2026-10-02" })).toBeUndefined();
    expect(openingBalanceDatePayload({ opening_balance: 100, opening_balance_date: "" })).toBeUndefined(); // legacy NULL
    expect(openingBalanceDatePayload(null)).toBeUndefined();
  });

  it("displays a stored effective date without a timezone shift", () => {
    expect(formatDisplayDate("2026-10-05")).toBe("05-10-2026");
  });
});
