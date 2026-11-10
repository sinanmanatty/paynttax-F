import { resolveCountryLabel } from "./countryAliases";
import { getTenantCountry } from "./tenant";

// ─────────────────────────────────────────────────────────────────────────
// Centralized tax-terminology resolver.
//
// PAYNTTAX's data model stays generic (tax_registration_number, tax_rate,
// tax_amount, taxable_amount, tax_components, ...) everywhere -- no
// country-specific DB columns like gst_amount/vat_amount/gstin/trn. Only
// the PRESENTATION differs by country, and only for the countries PAYNTTAX
// explicitly supports today (India, UAE). Every other country gets a
// generic "Tax" fallback -- this file makes no claim of jurisdiction-
// specific tax compliance for anywhere else.
//
// Every caller (forms, print) goes through getTaxProfile() / the thin
// wrappers below instead of its own `if (country === "india") ... else
// ...` -- see DesignerCanvas.tsx / BranchForm.tsx / CustomerForm.tsx for
// the call sites. Add a new supported country by adding one profile below,
// not by scattering another check through the codebase.
// ─────────────────────────────────────────────────────────────────────────

export type SupportedTaxCountry = "india" | "uae" | "generic";

export interface TaxProfile {
  /** Which profile this is -- "generic" for any unsupported country. */
  readonly key: SupportedTaxCountry;
  /** Company/customer/branch tax-registration-number field label, and the
   * print letterhead's registration-number line label (unified -- see
   * printTaxNumberLabel below). */
  readonly registrationLabel: string;
  readonly registrationPlaceholder: string;
  readonly stateLabel: string;
  /** Bare tax-name word, e.g. for a section heading. */
  readonly taxLabel: string;
  readonly taxRateLabel: string;
  readonly taxAmountLabel: string;
  readonly taxableAmountLabel: string;
}

const INDIA_PROFILE: TaxProfile = {
  key: "india",
  registrationLabel: "GSTIN",
  registrationPlaceholder: "GSTIN (15 characters)",
  stateLabel: "State / UT",
  taxLabel: "GST",
  taxRateLabel: "GST %",
  taxAmountLabel: "GST Amount",
  taxableAmountLabel: "Taxable Amount",
};

const UAE_PROFILE: TaxProfile = {
  key: "uae",
  registrationLabel: "TRN",
  registrationPlaceholder: "TRN (15 digits)",
  stateLabel: "State",
  taxLabel: "VAT",
  taxRateLabel: "VAT %",
  taxAmountLabel: "VAT Amount",
  // Preserves the exact wording PAYNTTAX has always shipped as its
  // (previously India-unaware) default totals label, per the task's
  // "preserve the existing exact UAE wording if already used
  // consistently" allowance -- avoids changing every existing UAE
  // tenant's invoice wording for no functional reason.
  taxableAmountLabel: "Total Before VAT",
};

// Every country PAYNTTAX has NOT explicitly built a profile for -- this is
// intentionally the fallback, not a second "non-India" bucket that quietly
// assumes VAT. Adding a new supported country means adding a profile
// above and a branch in getTaxProfile(), not editing this one.
const GENERIC_PROFILE: TaxProfile = {
  key: "generic",
  registrationLabel: "Tax Registration No.",
  registrationPlaceholder: "Tax Registration Number",
  stateLabel: "State",
  taxLabel: "Tax",
  taxRateLabel: "Tax %",
  taxAmountLabel: "Tax Amount",
  taxableAmountLabel: "Taxable Amount",
};

/** Tax terminology for the signed-in company's country (GST for India, VAT for UAE, Tax otherwise). Presentation only. */
export function getTenantTaxProfile(): TaxProfile {
  return getTaxProfile(getTenantCountry());
}

/** Single source of truth for country -> tax terminology. Unknown/blank
 * country safely resolves to the generic profile. */
export function getTaxProfile(country: string | undefined | null): TaxProfile {
  const raw = (country ?? "").trim().toLowerCase();
  // Recognize an already-resolved profile KEY directly, before any alias
  // resolution -- lets a frozen historical value (Invoice.tax_profile_key,
  // stamped once at posting time by the backend's mirror resolver,
  // utils.countryConfig.resolve_tax_profile_key) be passed straight
  // through without depending on resolveCountryLabel()'s alias table,
  // which could change independently of what "india"/"uae"/"generic"
  // mean as frozen profile keys. This is what makes passing a
  // tax_profile_key here actually immune to a future alias-table/country-
  // name-mapping change, not just re-deriving the same answer today.
  if (raw === "india") return INDIA_PROFILE;
  if (raw === "uae") return UAE_PROFILE;
  if (raw === "generic") return GENERIC_PROFILE;
  const resolved = resolveCountryLabel(country).trim().toLowerCase();
  if (resolved === "india") return INDIA_PROFILE;
  if (resolved === "united arab emirates") return UAE_PROFILE;
  return GENERIC_PROFILE;
}

/** Explicit, self-documenting alias for passing a known profile key
 * (rather than a country name) into getTaxProfile() -- same function,
 * named for readability at call sites that have a
 * Invoice.tax_profile_key in hand. */
export function getTaxProfileByKey(key: SupportedTaxCountry | string | null | undefined): TaxProfile {
  return getTaxProfile(key);
}

/**
 * Print/document tax-terminology resolution order for an ALREADY-POSTED
 * document (invoices today; see project notes for extending this to other
 * document types). Historical accuracy matters here -- an old invoice must
 * keep showing the terminology of the country it was actually posted
 * under, not whatever the tenant's company profile says today:
 *
 *   1. the document's own immutable tax-country snapshot (e.g.
 *      Invoice.tax_country -- NULL for drafts and for rows posted before
 *      this field existed)
 *   2. a company/profile snapshot already available in the print payload
 *      (e.g. the cached fetchCompanyProfile() result a page already has
 *      in hand for this print) -- same source as (3) today, kept as an
 *      explicit separate step so a real per-document snapshot can slot in
 *      here later without callers changing
 *   3. current backend company country (a fresh fetchCompanyProfile() /
 *      GET /profile/me call)
 *   4. authenticated tenant context -- localStorage (utils/tenant.ts's
 *      getTenantCountry()) -- FALLBACK ONLY, never step 1
 *   5. generic tax profile (getTaxProfile's own default when every one of
 *      the above is missing/unrecognized)
 *
 * Every step after the first is optional -- pass only what the caller
 * actually has. Stops at the first non-empty value.
 */
export function resolvePrintTaxProfile(sources: {
  /** Invoice.tax_profile_key -- the frozen india/uae/generic
   * classification. Preferred over documentTaxCountry when both are
   * present: it's immune to a later alias-table/mapping change,
   * documentTaxCountry is not (see getTaxProfile()'s own comment). */
  documentTaxProfileKey?: string | null;
  /** Invoice.tax_country -- raw historical country text, used only when
   * no profile key was stamped (legacy rows predating that column). */
  documentTaxCountry?: string | null;
  companySnapshotCountry?: string | null;
  currentCompanyCountry?: string | null;
  tenantCountry?: string | null;
}): TaxProfile {
  const value =
    sources.documentTaxProfileKey ||
    sources.documentTaxCountry ||
    sources.companySnapshotCountry ||
    sources.currentCompanyCountry ||
    sources.tenantCountry ||
    null;
  return getTaxProfile(value);
}

export const isIndia = (country: string | undefined | null): boolean =>
  getTaxProfile(country).key === "india";

// ── Thin, backward-compatible wrappers over getTaxProfile() ───────────────
// Existing call sites (BranchForm, CustomerForm, DesignerCanvas, ...) keep
// working unchanged; they now get real UAE/generic terminology instead of
// a hardcoded "TRN"/"VAT" for every non-India country.

export function taxRegistrationLabel(country: string | undefined | null): string {
  return getTaxProfile(country).registrationLabel;
}

export function taxRegistrationPlaceholder(country: string | undefined | null): string {
  return getTaxProfile(country).registrationPlaceholder;
}

export function stateLabel(country: string | undefined | null): string {
  return getTaxProfile(country).stateLabel;
}

/** Company tax-registration number line on a printed document, e.g.
 * "GSTIN: 12AB..." (India), "TRN: 123..." (UAE), "Tax Registration No.:
 * ..." (everywhere else). */
export function printTaxNumberLabel(country: string | undefined | null): string {
  return getTaxProfile(country).registrationLabel;
}

/** Totals-block label for the amount a document's tax is calculated on. */
export function printTaxableAmountLabel(country: string | undefined | null): string {
  return getTaxProfile(country).taxableAmountLabel;
}

/** Totals-block / line-item label for the tax amount itself. Component-level
 * CGST/SGST/IGST breakup (when the invoice's tax has components) is a
 * separate, opt-in enhancement -- this is the fallback single-line label. */
export function printTaxAmountLabel(country: string | undefined | null): string {
  return getTaxProfile(country).taxAmountLabel;
}

/** Line-item column header for the tax rate/percentage. */
export function printTaxPercentLabel(country: string | undefined | null): string {
  return getTaxProfile(country).taxRateLabel;
}
