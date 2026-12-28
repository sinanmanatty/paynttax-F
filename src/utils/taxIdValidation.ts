// Client-side mirror of backend services/taxId/validator.py (format + checksum only).
// The backend is authoritative; this only gives instant feedback while typing.
// EU/UK numbers and countries without a confirmed rule use the generic rule here;
// the backend applies the stricter python-stdnum check for EU/UK.

export interface TaxIdCheck {
  ok: boolean;
  normalized: string | null;
  error?: string;
}

const ALIASES: Record<string, string> = {
  uae: "united arab emirates", "u.a.e": "united arab emirates", "u.a.e.": "united arab emirates",
  emirates: "united arab emirates", ae: "united arab emirates",
  ksa: "saudi arabia", "k.s.a": "saudi arabia", saudi: "saudi arabia", sa: "saudi arabia", in: "india",
  om: "oman", bh: "bahrain",
};

const STATE_CODES = new Set([...Array.from({ length: 38 }, (_, i) => String(i + 1).padStart(2, "0")), "97", "99"]);
const PAN_TYPES = "PCHFATBLJG";
const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const LABEL_PREFIX = /^(?:GSTIN|GST\s*IN|GST\s*NO|GST|TRN|VATIN|TAX\s*REG(?:ISTRATION)?\s*(?:NO|NUMBER)?|VAT\s*(?:REG(?:ISTRATION)?)?\s*(?:NO|NUMBER)?|TIN|PAN)\s*[:#\-.]*\s*/i;

export function normalizeTaxId(value: string | null | undefined): string | null {
  if (value == null) return null;
  let t = String(value).normalize("NFKC").replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0)).trim();
  if (!t) return null;
  t = t.replace(LABEL_PREFIX, "").replace(/[\s\-./_]+/g, "").toUpperCase();
  return t || null;
}

export function gstinCheckChar(first14: string): string {
  let total = 0;
  for (let i = 0; i < first14.length; i++) {
    const v = ALPHABET.indexOf(first14[i]) * (i % 2 === 0 ? 1 : 2);
    total += Math.floor(v / 36) + (v % 36);
  }
  return ALPHABET[(36 - (total % 36)) % 36];
}

export function validateTaxId(country: string | null | undefined, value: string | null | undefined): TaxIdCheck {
  const n = normalizeTaxId(value);
  if (n === null) return { ok: true, normalized: null };
  const raw = (country ?? "").trim().toLowerCase();
  const c = ALIASES[raw] ?? raw;
  const fail = (error: string): TaxIdCheck => ({ ok: false, normalized: n, error });

  if (c === "india") {
    if (n.length === 10) {
      return /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(n) && PAN_TYPES.includes(n[3]) ? { ok: true, normalized: n } : fail("PAN must look like AAAAA9999A");
    }
    if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(n)) return fail("GSTIN must be 15 characters, e.g. 22AAAAA0000A1Z5");
    if (!STATE_CODES.has(n.slice(0, 2))) return fail("GSTIN state code is not valid");
    if (!PAN_TYPES.includes(n[5])) return fail("GSTIN contains an invalid PAN holder type");
    if (gstinCheckChar(n.slice(0, 14)) !== n[14]) return fail("GSTIN check character is wrong - re-check the number");
    return { ok: true, normalized: n };
  }
  if (c === "united arab emirates") {
    return /^[0-9]{15}$/.test(n) ? { ok: true, normalized: n } : fail("UAE TRN must be exactly 15 digits");
  }
  if (c === "saudi arabia") {
    return /^3[0-9]{13}3$/.test(n) ? { ok: true, normalized: n } : fail("Saudi VAT number must be 15 digits starting and ending with 3");
  }
  if (c === "bahrain") {
    return /^[0-9]{15}$/.test(n) ? { ok: true, normalized: n } : fail("Bahrain VAT account number must be exactly 15 digits");
  }
  if (c === "oman") {
    return /^OM[0-9]{9}[0-9X]$/.test(n) ? { ok: true, normalized: n } : fail("Oman VATIN must be OM followed by 10 digits, e.g. OM1100012345");
  }
  return /^[A-Z0-9]{5,30}$/.test(n) ? { ok: true, normalized: n } : fail("Tax number must be 5-30 letters or digits");
}
