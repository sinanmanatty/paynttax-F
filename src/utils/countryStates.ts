import { resolveCountryLabel } from "./countryAliases";

// Single canonical State/Region source for every form that has a Country
// field (Customer/Supplier, Branch, Admin, Tax setup). Only countries that
// PAYNTTAX actually needs a controlled list for are listed here; any other
// country falls back to a free-text State field (see StateField.tsx) rather
// than showing another country's regions.

export type CountryState = {
  name: string;
  /** GST state code (India only) -- not stored today, kept for GST logic. */
  gstCode?: string;
};

// Current official 28 States + 8 Union Territories with their GST state
// codes (code 25 was retired when Daman & Diu merged into 26).
export const INDIA_STATES: CountryState[] = [
  { name: "Andaman and Nicobar Islands", gstCode: "35" },
  { name: "Andhra Pradesh", gstCode: "37" },
  { name: "Arunachal Pradesh", gstCode: "12" },
  { name: "Assam", gstCode: "18" },
  { name: "Bihar", gstCode: "10" },
  { name: "Chandigarh", gstCode: "04" },
  { name: "Chhattisgarh", gstCode: "22" },
  { name: "Dadra and Nagar Haveli and Daman and Diu", gstCode: "26" },
  { name: "Delhi", gstCode: "07" },
  { name: "Goa", gstCode: "30" },
  { name: "Gujarat", gstCode: "24" },
  { name: "Haryana", gstCode: "06" },
  { name: "Himachal Pradesh", gstCode: "02" },
  { name: "Jammu and Kashmir", gstCode: "01" },
  { name: "Jharkhand", gstCode: "20" },
  { name: "Karnataka", gstCode: "29" },
  { name: "Kerala", gstCode: "32" },
  { name: "Ladakh", gstCode: "38" },
  { name: "Lakshadweep", gstCode: "31" },
  { name: "Madhya Pradesh", gstCode: "23" },
  { name: "Maharashtra", gstCode: "27" },
  { name: "Manipur", gstCode: "14" },
  { name: "Meghalaya", gstCode: "17" },
  { name: "Mizoram", gstCode: "15" },
  { name: "Nagaland", gstCode: "13" },
  { name: "Odisha", gstCode: "21" },
  { name: "Puducherry", gstCode: "34" },
  { name: "Punjab", gstCode: "03" },
  { name: "Rajasthan", gstCode: "08" },
  { name: "Sikkim", gstCode: "11" },
  { name: "Tamil Nadu", gstCode: "33" },
  { name: "Telangana", gstCode: "36" },
  { name: "Tripura", gstCode: "16" },
  { name: "Uttar Pradesh", gstCode: "09" },
  { name: "Uttarakhand", gstCode: "05" },
  { name: "West Bengal", gstCode: "19" },
];

export const UAE_EMIRATES: CountryState[] = [
  { name: "Abu Dhabi" },
  { name: "Ajman" },
  { name: "Dubai" },
  { name: "Fujairah" },
  { name: "Ras Al Khaimah" },
  { name: "Sharjah" },
  { name: "Umm Al Quwain" },
];

// Keyed by canonical country label, lower-cased (same keys as
// currencyFromCountry.ts / countryAliases.ts).
const STATES_BY_COUNTRY: Record<string, CountryState[]> = {
  india: INDIA_STATES,
  "united arab emirates": UAE_EMIRATES,
};

/** Controlled State/UT list for a country, or null when it has none (free text). */
export function getStatesForCountry(country: string | undefined | null): CountryState[] | null {
  if (!country) return null;
  const label = resolveCountryLabel(country).trim().toLowerCase();
  return STATES_BY_COUNTRY[label] ?? null;
}

/** True when `state` may stay selected after the country changed to `country`. */
export function isStateValidForCountry(
  country: string | undefined | null,
  state: string | undefined | null,
): boolean {
  if (!state) return true;
  const list = getStatesForCountry(country);
  if (!list) return true; // free-text country: nothing to validate against
  return list.some((s) => s.name === state);
}

/** GST state code for an Indian state name, or null. */
export function gstStateCode(state: string | undefined | null): string | null {
  return INDIA_STATES.find((s) => s.name === state)?.gstCode ?? null;
}
