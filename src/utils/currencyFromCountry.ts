import { resolveCountryLabel } from "./countryAliases";

// Country -> default currency, mirroring the backend resolver
// (backend/paynttax-B/utils/countryConfig.py). Kept as a small static map
// rather than a currency-data npm package since only this ERP's actual
// configured markets need a default -- everything else falls back to a
// neutral value, same rule the backend applies.
//
// Used by AdminForm.tsx to preview/pre-fill the currency a new Admin will
// get (Admin.country is inherited server-side from the SuperAdmin, so this
// is purely a UI preview -- the backend is the source of truth and derives
// the same default independently if the field is left untouched).

// Canonical country label (as produced by CountrySelect.tsx /
// react-select-country-list) -> ISO 4217 currency code.
const COUNTRY_CURRENCY_MAP: Record<string, string> = {
  india: "INR",
  "united arab emirates": "AED",
  "saudi arabia": "SAR",
  qatar: "QAR",
  oman: "OMR",
  kuwait: "KWD",
  bahrain: "BHD",
  "united kingdom": "GBP",
  "united states": "USD",
};

// Deliberately not "AED" or "INR" -- see countryConfig.py's
// NEUTRAL_FALLBACK_CURRENCY for the reasoning.
export const NEUTRAL_FALLBACK_CURRENCY = "USD";

/**
 * Resolve the default currency for a country value, accepting either the
 * canonical full name ("United Arab Emirates") or a common alias/short
 * form ("UAE") via resolveCountryLabel (shared with CountrySelect.tsx).
 * Returns NEUTRAL_FALLBACK_CURRENCY for an unmapped or missing country.
 */
export function defaultCurrencyForCountry(country: string | undefined | null): string {
  if (!country) return NEUTRAL_FALLBACK_CURRENCY;
  const label = resolveCountryLabel(country).trim().toLowerCase();
  return COUNTRY_CURRENCY_MAP[label] || NEUTRAL_FALLBACK_CURRENCY;
}
