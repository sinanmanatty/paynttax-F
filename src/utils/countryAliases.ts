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
