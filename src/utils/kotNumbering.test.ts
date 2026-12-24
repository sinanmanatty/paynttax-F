import { describe, expect, it } from "vitest";
import { KOT_DAY_STARTS, KOT_YEAR_STARTS, toKotNumberReset } from "./kotNumbering";

describe("KOT number settings", () => {
  it("reads the stored choice and falls back to never for an older server", () => {
    expect(["never", "daily", "yearly", undefined, "weekly"].map(toKotNumberReset)).toEqual([
      "never", "daily", "yearly", "never", "never",
    ]);
  });

  it("offers the hours and months the server accepts", () => {
    expect([KOT_DAY_STARTS[0], KOT_DAY_STARTS[4], KOT_DAY_STARTS[12]]).toEqual([
      { value: "0", label: "12:00 midnight" }, { value: "4", label: "4:00 AM" }, { value: "12", label: "12:00 noon" },
    ]);
    expect(KOT_DAY_STARTS).toHaveLength(13);
    expect([KOT_YEAR_STARTS[0].value, KOT_YEAR_STARTS[3].label, KOT_YEAR_STARTS[11].value]).toEqual(["1", "April", "12"]);
  });
});
