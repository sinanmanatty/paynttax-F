import { afterEach, describe, expect, it } from "vitest";
import { forceCurrencyForTests } from "../utils/currency";
import { SETTINGS_REGISTRY } from "../pages/settings/generalSettingsRegistry";
import { roundOffFor } from "./useTotalRoundingStep";

const steps = () => {
  const entry = SETTINGS_REGISTRY.find((s) => s.id === "total-rounding") as { options: { value: string }[] };
  return entry.options.map((o) => o.value);
};

afterEach(() => forceCurrencyForTests("INR"));

describe("round off to 0.005", () => {
  it("is offered only to 3-decimal companies", () => {
    expect(steps()).toEqual(["none", "0.05", "1"]);
    forceCurrencyForTests("KWD");
    expect(steps()).toEqual(["none", "0.005", "0.05", "1"]);
  });

  it("brings a total to the nearest 0.005", () => {
    expect(roundOffFor(1.002, 0.005, "nearest", 3)).toBe(-0.002);
    expect(roundOffFor(1.003, 0.005, "nearest", 3)).toBe(0.002);
    expect(roundOffFor(117.999, 0.005, "nearest", 3)).toBe(0.001);
    expect(roundOffFor(1.001, 0.005, "up", 3)).toBe(0.004);
  });
});
