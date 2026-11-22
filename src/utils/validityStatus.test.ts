import { describe, expect, it } from "vitest";
import { validityStatus } from "./validityStatus";

const now = new Date("2026-11-18T12:00:00");

describe("validityStatus", () => {
  it("inactive flag wins", () => {
    expect(validityStatus(false, null, null, now)).toBe("Inactive");
  });
  it("expired when end passed", () => {
    expect(validityStatus(true, "2026-09-18T00:00:00", "2026-09-20T23:59:59", now)).toBe("Expired");
  });
  it("scheduled before start", () => {
    expect(validityStatus(true, "2026-12-01T00:00:00", "2026-12-05T23:59:59", now)).toBe("Scheduled");
  });
  it("active inside window and when open-ended", () => {
    expect(validityStatus(true, "2026-11-01T00:00:00", "2026-11-30T23:59:59", now)).toBe("Active");
    expect(validityStatus(true, null, null, now)).toBe("Active");
  });
});
