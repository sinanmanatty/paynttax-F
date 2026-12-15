import { describe, expect, it } from "vitest";
import { KITCHEN_MODES, shouldAutoPrintKot, toKitchenMode } from "./kitchenMode";

describe("toKitchenMode", () => {
  it("keeps the known modes", () => {
    expect(toKitchenMode("screen")).toBe("screen");
    expect(toKitchenMode("printer")).toBe("printer");
    expect(toKitchenMode("none")).toBe("none");
  });

  it("falls back to screen for anything else, so the kitchen check is never weakened by bad data", () => {
    for (const v of [undefined, null, "", "KDS", "off", 0, {}]) expect(toKitchenMode(v)).toBe("screen");
  });

  it("offers exactly the three modes, screen first", () => {
    expect(KITCHEN_MODES.map((m) => m.value)).toEqual(["screen", "printer", "none"]);
  });
});

describe("shouldAutoPrintKot", () => {
  it("prints the KOT slip by itself only for a printer-only kitchen", () => {
    expect(shouldAutoPrintKot("printer")).toBe(true);
    expect(shouldAutoPrintKot("screen")).toBe(false);
    expect(shouldAutoPrintKot("none")).toBe(false);
  });
});
