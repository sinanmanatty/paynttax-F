import { afterEach, describe, expect, it, vi } from "vitest";
import { getExpiryStatus } from "./BatchPickerModal";

afterEach(() => vi.useRealTimers());

describe("batch expiry status", () => {
  it("a batch is still good on its expiry day, even late in the day", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 9, 23, 30));
    expect(getExpiryStatus("2026-12-09")).toBe("soon");
    expect(getExpiryStatus("2026-12-09T00:00:00Z")).toBe("soon");
  });

  it("expired from the next day, soon for 30 days, ok after that", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 9, 0, 5));
    expect(getExpiryStatus("2026-12-08")).toBe("expired");
    expect(getExpiryStatus("2027-01-08")).toBe("soon");
    expect(getExpiryStatus("2027-01-09")).toBe("ok");
    expect(getExpiryStatus(null)).toBe("none");
    expect(getExpiryStatus("not a date")).toBe("none");
  });
});
