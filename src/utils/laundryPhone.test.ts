// Same fixture file as the backend (paynttax-B tests/fixtures/laundry_phone_cases.json): T-PH-13.
import { describe, expect, it } from "vitest";
import raw from "./laundryPhoneCases.json?raw";
import { normalizeMobile } from "./laundryPhone";

const cases = JSON.parse(raw) as {
  valid: { country: string; input: string; e164: string; national: string }[];
  invalid: { country: string; input: string }[];
};

describe("laundry mobile rules (spec Q5)", () => {
  it.each(cases.valid)("$country $input -> $e164", ({ country, input, e164, national }) => {
    expect(normalizeMobile(input, country)).toEqual({ ok: true, e164, national });
  });

  it.each(cases.invalid)("$country $input is refused", ({ country, input }) => {
    expect(normalizeMobile(input, country).ok).toBe(false);
  });
});
