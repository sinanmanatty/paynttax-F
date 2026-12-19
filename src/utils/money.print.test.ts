import { afterEach, describe, expect, it } from "vitest";
import { forceCurrencyForTests } from "./currency";
import { amountInWords } from "./amountInWords";
import { formatAmount } from "../components/print/templates/thermal/ThermalReceiptPreview";

afterEach(() => forceCurrencyForTests("INR"));

describe("printed amounts follow the currency's decimals", () => {
  it("prints thermal amounts with the document currency's decimals", () => {
    expect(formatAmount(1.2345, "KWD")).toBe("1.235");
    expect(formatAmount(1.2, "AED")).toBe("1.20");
  });

  it("uses the company currency when the document has none", () => {
    forceCurrencyForTests("KWD");
    expect(formatAmount(2)).toBe("2.000");
  });

  it("counts the minor unit of 3- and 0-decimal currencies in words", () => {
    expect(amountInWords(1.125, "JOD")).toBe("JOD One and 125/1000 Only");
    expect(amountInWords(125, "JPY")).toBe("JPY One Hundred Twenty Five Only");
    expect(amountInWords(1.25, "CHF")).toBe("CHF One and 25/100 Only");
  });
});
