import countryList from "react-select-country-list";

// Common abbreviations/aliases for country search, plus legacy values already
// saved to the DB by the old hardcoded CustomerForm dropdown (which stored
// short codes like "UAE" directly instead of the full ISO name). Both the
// CountrySelect search box and its value-resolution use this map so old
// records still show correctly and typing an abbreviation finds the country.
export const COUNTRY_ALIASES: Record<string, string> = {
  uae: "United Arab Emirates",
  "u.a.e": "United Arab Emirates",
  "u.a.e.": "United Arab Emirates",
  emirates: "United Arab Emirates",
  ksa: "Saudi Arabia",
  "k.s.a": "Saudi Arabia",
  saudi: "Saudi Arabia",
  qatar: "Qatar",
  oman: "Oman",
  kuwait: "Kuwait",
  bahrain: "Bahrain",
  india: "India",
  uk: "United Kingdom",
  gb: "United Kingdom",
  britain: "United Kingdom",
  usa: "United States",
  us: "United States",
  america: "United States",
};

// Resolve a raw stored/typed value to the canonical react-select-country-list
// label. Falls back to the raw value unchanged when it's already a full
// canonical name (or has no known alias), so this is safe to run on every
// existing "country" field without a migration.
export function resolveCountryLabel(raw: string | undefined | null): string {
  if (!raw) return "";
  const key = raw.trim().toLowerCase();
  return COUNTRY_ALIASES[key] || raw;
}

// ISO alpha-2 code -> country label, built once from the same
// react-select-country-list data CountrySelect.tsx already uses.
let countryCodeByLabel: Record<string, string> | null = null;

function getCountryCodeByLabel(): Record<string, string> {
  if (!countryCodeByLabel) {
    countryCodeByLabel = {};
    for (const { value, label } of countryList().getData()) {
      countryCodeByLabel[label.toLowerCase()] = value;
    }
  }
  return countryCodeByLabel;
}

// Standard Unicode trick: a flag emoji is just the two regional-indicator
// symbols for an ISO alpha-2 code (e.g. "AE" -> 🇦🇪). No flag
// image/data file needed.
function isoCodeToFlagEmoji(isoCode: string): string {
  return isoCode
    .toUpperCase()
    .replace(/./g, (char) => String.fromCodePoint(127397 + char.charCodeAt(0)));
}

// Resolves a raw stored/typed country value (alias or canonical name) to its
// flag emoji, reusing react-select-country-list (already a project
// dependency, already the source CountrySelect.tsx renders from) instead of
// a separate flag library or hardcoded emoji map. Returns null when the
// value can't be matched to a known ISO country -- callers should fall back
// to showing the country name with no icon in that case.
export function getCountryFlagEmoji(raw: string | undefined | null): string | null {
  const label = resolveCountryLabel(raw);
  if (!label) return null;
  const isoCode = getCountryCodeByLabel()[label.toLowerCase()];
  return isoCode ? isoCodeToFlagEmoji(isoCode) : null;
}
