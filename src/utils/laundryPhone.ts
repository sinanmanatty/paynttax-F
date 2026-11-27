// International mobile numbers for Laundry (spec v5 section 9.6, decision Q5).
// Mirror of paynttax-B services/laundry/laundryPhone.py; both are tested against
// the same fixture file (laundryPhoneCases.json). The server is the authority.

const MOBILE_RULES: Record<string, [number, string]> = {
  "91": [10, "6789"],
  "971": [9, "5"],
  "966": [9, "5"],
  "974": [8, "3567"],
  "968": [8, "79"],
  "965": [8, "4569"],
  "973": [8, "36"],
};

export const ISO_DIAL: Record<string, string> = {
  IN: "91", AE: "971", SA: "966", QA: "974", OM: "968", KW: "965", BH: "973", GB: "44", UK: "44", US: "1",
};

const NAME_DIAL: Record<string, string> = {
  india: "91", "united arab emirates": "971", uae: "971", "saudi arabia": "966", qatar: "974", oman: "968",
  kuwait: "965", bahrain: "973", "united kingdom": "44", "united states": "1",
};

const KNOWN_CODES = Object.keys(MOBILE_RULES).sort((a, b) => b.length - a.length);

export const LAUNDRY_COUNTRY_OPTIONS = [
  { value: "IN", label: "+91 India" },
  { value: "AE", label: "+971 UAE" },
  { value: "SA", label: "+966 Saudi Arabia" },
  { value: "QA", label: "+974 Qatar" },
  { value: "OM", label: "+968 Oman" },
  { value: "KW", label: "+965 Kuwait" },
  { value: "BH", label: "+973 Bahrain" },
  { value: "GB", label: "+44 United Kingdom" },
  { value: "US", label: "+1 United States" },
];

export function dialCodeFor(country: string | null | undefined): string | null {
  const value = String(country ?? "").trim();
  if (!value) return null;
  if (/^\+?\d+$/.test(value)) return value.replace("+", "");
  if (ISO_DIAL[value.toUpperCase()]) return ISO_DIAL[value.toUpperCase()];
  return NAME_DIAL[value.toLowerCase()] ?? null;
}

export function isoForCountry(country: string | null | undefined): string {
  const dial = dialCodeFor(country);
  const match = Object.entries(ISO_DIAL).find(([iso, code]) => code === dial && iso !== "UK");
  return match ? match[0] : "IN";
}

export type PhoneResult = { ok: true; e164: string; national: string } | { ok: false; error: string };

export function normalizeMobile(raw: string | null | undefined, country?: string | null): PhoneResult {
  const text = String(raw ?? "").trim().replace(/[\s\-().]/g, "");
  if (!text) return { ok: false, error: "Enter the customer's mobile number." };
  let digits: string;
  if (text.startsWith("+")) digits = text.slice(1);
  else if (text.startsWith("00")) digits = text.slice(2);
  else {
    const dial = dialCodeFor(country);
    if (!dial) return { ok: false, error: "Choose the country code or type the number with +." };
    digits = dial + (text.startsWith("0") ? text.slice(1) : text);
  }
  if (!/^\d+$/.test(digits)) return { ok: false, error: "The mobile number may contain digits only." };
  for (const code of KNOWN_CODES) {
    if (digits.startsWith(code)) {
      const national = digits.slice(code.length);
      const [length, first] = MOBILE_RULES[code];
      if (national.length !== length || !first.includes(national[0])) {
        return { ok: false, error: `+${code} ${national} is not a valid mobile number.` };
      }
      return { ok: true, e164: `+${digits}`, national };
    }
  }
  if (digits.length < 8 || digits.length > 15) return { ok: false, error: "An international number has 8 to 15 digits." };
  const dial = ["44", "1"].find((code) => digits.startsWith(code)) ?? "";
  return { ok: true, e164: `+${digits}`, national: digits.slice(dial.length) };
}

export function formatMobile(e164: string | null | undefined): string {
  const digits = String(e164 ?? "").replace(/\D/g, "");
  const code = KNOWN_CODES.find((c) => digits.startsWith(c)) ?? ["44", "1"].find((c) => digits.startsWith(c));
  if (!code) return e164 ?? "";
  const national = digits.slice(code.length);
  return `+${code} ${national}`;
}
