import countryList from "react-select-country-list";
import { getCountry } from "countries-and-timezones";

// Country->timezone default. Reuses CountrySelect's own working lookup
// pattern (find the {value,label} pair in the already-loaded ISO list)
// instead of trusting react-select-country-list's getValue(label) --
// this is the exact approach CountrySelect.tsx already proves correct.
export function defaultTimezoneForCountryLabel(countryLabel: string): string | null {
  const options = countryList().getData(); // [{ value: "AE", label: "United Arab Emirates" }, ...]
  const match = options.find((o: { value: string; label: string }) => o.label === countryLabel);
  if (!match) return null;

  const country = getCountry(match.value); // countries-and-timezones keyed by ISO alpha-2
  if (!country || country.timezones.length === 0) return null;

  // Multi-timezone countries (US, Australia, Russia...) -- alphabetically
  // first is an arbitrary but deterministic default; the Timezone field
  // stays editable so the admin fixes it for their actual branch.
  return [...country.timezones].sort()[0];
}
