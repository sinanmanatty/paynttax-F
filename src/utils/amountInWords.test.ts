import { describe, expect, it } from "vitest";
import { amountInWords, withAmountInWords } from "./amountInWords";

describe("amountInWords", () => {
  it("counts rupees in lakh and crore with paise", () => {
    expect(amountInWords(12345678.5, "INR")).toBe(
      "Rupees One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight and Fifty Paise Only",
    );
  });
  it("uses million grouping and 1000 subunits where the currency has them", () => {
    expect(amountInWords(1000000, "USD")).toBe("Dollars One Million Only");
    expect(amountInWords(1.125, "KWD")).toBe("Dinar One and One Hundred Twenty Five Fils Only");
  });
  it("prints nothing for an unusable amount or currency", () => {
    expect(amountInWords(0, "INR")).toBe("");
    expect(amountInWords(10, "")).toBe("");
  });
  it("fills only a blank snapshot", () => {
    expect(withAmountInWords({ amountInWords: "", total: 1, currencySymbol: "INR" }).amountInWords).toBe("Rupee One Only");
    expect(withAmountInWords({ amountInWords: "As typed", total: 1, currencySymbol: "INR" }).amountInWords).toBe("As typed");
  });
});
