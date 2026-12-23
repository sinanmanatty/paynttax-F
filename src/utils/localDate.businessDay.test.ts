import { describe, expect, it } from "vitest";
import { businessDay, parseStoredLocal } from "./localDate";

// Business dates are company-local time sent with a "Z". An India bill made after 18:30 used to print the next day.
describe("businessDay", () => {
  it("keeps the stored day for an evening bill", () => {
    expect(businessDay("2026-12-23T18:31:00Z")).toBe("2026-12-23");
    expect(businessDay("2026-12-23T23:59:59.958191Z")).toBe("2026-12-23");
    expect(businessDay("2026-12-23T00:05:00+00:00")).toBe("2026-12-23");
    expect(businessDay("2026-12-23 21:00:00")).toBe("2026-12-23");
    expect(businessDay("2026-12-23")).toBe("2026-12-23");
  });

  it("leaves anything else alone", () => {
    expect(businessDay(undefined)).toBe("");
    expect(businessDay("23/12/2026")).toBe("23/12/2026");
  });
});

describe("parseStoredLocal", () => {
  it("shows the stored clock time in any browser zone", () => {
    for (const text of ["2026-12-23T21:00:00Z", "2026-12-23T21:00:00+00:00", "2026-12-23T21:00:00"]) {
      const date = parseStoredLocal(text)!;
      expect([date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours()]).toEqual([2026, 12, 23, 21]);
    }
    expect(parseStoredLocal("2026-12-23")!.getDate()).toBe(23);
  });

  it("returns null for missing or unreadable text", () => {
    expect(parseStoredLocal("")).toBe(null);
    expect(parseStoredLocal("not-a-date")).toBe(null);
  });
});
