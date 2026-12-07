import { COUNTRY_CURRENCIES } from "./countryCurrencyData";
import { resolveCountryLabel } from "./countryAliases";

// Country -> default currency, mirroring the backend resolver
// (backend/paynttax-B/utils/countryConfig.py).
//
// Used by AdminForm.tsx to preview/pre-fill the currency a new Admin will
// get (Admin.country is inherited server-side from the SuperAdmin, so this
// is purely a UI preview -- the backend is the source of truth and derives
// the same default independently if the field is left untouched).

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
  return COUNTRY_CURRENCIES[label] || NEUTRAL_FALLBACK_CURRENCY;
}
