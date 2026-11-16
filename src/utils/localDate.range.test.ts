import { afterEach, describe, expect, it } from "vitest";
import { isWithinLocalDateRange, parseBusinessDate, toLocalDateInput } from "./localDate";

const ORIGINAL_TZ = process.env.TZ;
afterEach(() => {
  if (ORIGINAL_TZ === undefined) delete process.env.TZ;
  else process.env.TZ = ORIGINAL_TZ;
});

describe("parseBusinessDate", () => {
  it("reads a calendar date as local midnight, not UTC midnight", () => {
    const d = parseBusinessDate("2026-11-13")!;
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2026, 10, 13, 0, 0]);
  });
  it("returns null for empty or unparseable input", () => {
    expect(parseBusinessDate("")).toBeNull();
    expect(parseBusinessDate(null)).toBeNull();
    expect(parseBusinessDate("not a date")).toBeNull();
  });
});

describe("toLocalDateInput default", () => {
  it("is the local calendar day at 00:30 local, not the previous UTC day", () => {
    process.env.TZ = "Asia/Kolkata";
    const justAfterLocalMidnight = new Date(2026, 10, 13, 0, 30); // 2026-11-12T19:00Z
    expect(toLocalDateInput(justAfterLocalMidnight)).toBe("2026-11-13");
    expect(justAfterLocalMidnight.toISOString().slice(0, 10)).toBe("2026-11-12"); // the old default
  });
});

describe("isWithinLocalDateRange", () => {
  it.each(["Asia/Kolkata", "America/Los_Angeles", "UTC"])("includes the whole `to` day and the `from` day (%s)", (tz) => {
    process.env.TZ = tz;
    const day = "2026-11-13";
    expect(isWithinLocalDateRange("2026-11-13T00:00:00", day, day)).toBe(true);   // midnight-stamped adjustment
    expect(isWithinLocalDateRange("2026-11-13T12:00:00", day, day)).toBe(true);
    expect(isWithinLocalDateRange("2026-11-13T23:59:59", day, day)).toBe(true);
    expect(isWithinLocalDateRange("2026-11-12T23:59:59", day, day)).toBe(false);
    expect(isWithinLocalDateRange("2026-11-14T00:00:00", day, day)).toBe(false);
  });
  it.each(["Asia/Kolkata", "America/Los_Angeles"])("treats a date-only expiry as that calendar day (%s)", (tz) => {
    process.env.TZ = tz;
    expect(isWithinLocalDateRange("2026-11-13", "2026-11-13", "2026-11-13")).toBe(true);
    expect(isWithinLocalDateRange("2026-11-12", "2026-11-13", "2026-11-13")).toBe(false);
    expect(isWithinLocalDateRange("2026-11-14", "2026-11-13", "2026-11-13")).toBe(false);
    expect(isWithinLocalDateRange("2026-11-20", "2026-11-13", "2026-11-30")).toBe(true);
  });
  it("treats empty bounds as open and keeps unparseable rows visible", () => {
    expect(isWithinLocalDateRange("2026-11-13", "", "")).toBe(true);
    expect(isWithinLocalDateRange("2026-11-13", "2026-11-14", "")).toBe(false);
    expect(isWithinLocalDateRange("2026-11-13", "", "2026-11-12")).toBe(false);
    expect(isWithinLocalDateRange("garbage", "2026-11-13", "2026-11-13")).toBe(true);
  });
});
