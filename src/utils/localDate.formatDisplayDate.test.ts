import { describe, expect, it } from "vitest";
import { formatDisplayDate, toLocalDateInput } from "./localDate";

describe("formatDisplayDate", () => {
  it("shows calendar business dates without a timezone shift", () => {
    expect(formatDisplayDate("2026-09-18")).toBe("18-09-2026");
    expect(formatDisplayDate("2026-09-29T00:00:00Z")).toBe("29-09-2026");
    expect(formatDisplayDate("2026-09-29T00:00:00")).toBe("29-09-2026");
  });
  it("shows a real timestamp as the browser-local day", () => {
    const value = "2026-09-08T09:59:15.192110Z";
    const [y, m, d] = toLocalDateInput(new Date(value)).split("-");
    expect(formatDisplayDate(value)).toBe(`${d}-${m}-${y}`);
  });
  it("leaves empty or unparseable values alone", () => {
    expect(formatDisplayDate(null)).toBe("");
    expect(formatDisplayDate("not a date")).toBe("not a date");
  });
});
