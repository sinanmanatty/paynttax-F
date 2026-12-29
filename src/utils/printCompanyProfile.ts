import { useEffect, useState } from "react";
import { getBranchPrintHeader, getMyProfile, type BranchPrintHeader } from "../services/profileService";
import { NEUTRAL_FALLBACK_CURRENCY } from "./currencyFromCountry";
import type { PrintBranch } from "./printBranch";
import { withOfflineCopy } from "../offline/offlineCopy";

export type PrintCompanyProfile = {
  companyName: string;
  companyLocalName: string;
  companyAddress: string;
  companyPhone: string;
  trn: string;
  currencySymbol: string;
  // True only when the backend returned the tenant's real currency. False
  // means `currencySymbol` is the neutral fallback (profile still loading,
  // fetch failed, or no currency configured) and must not be written into
  // documents or label designs.
  currencyResolved?: boolean;
  // Tenant/company country, straight from the backend's GET /profile/me
  // (profileRouteHandler.get_my_profile already resolves it server-side
  // from Admin.country / the sub-user's parent Admin). This is the
  // authoritative source for print tax terminology -- see
  // utils/taxLabels.ts's getTaxProfile() -- and takes priority over the
  // localStorage-only getTenantCountry() fallback in utils/tenant.ts,
  // which now only kicks in when this profile fetch itself is unavailable
  // (e.g. a Template Designer preview with no printData at all).
  country: string | null;
};

const emptyProfile: PrintCompanyProfile = {
  companyName: "",
  companyLocalName: "",
  companyAddress: "",
  companyPhone: "",
  trn: "",
  // The backend now always derives a tenant-appropriate currency (explicit
  // Admin.currency_symbol, else country-derived -- see
  // profileRouteHandler.get_my_profile / utils.countryConfig on the
  // backend). This only fires if the profile fetch itself fails below, so
  // it must stay country/tenant-neutral rather than assuming "AED".
  currencySymbol: NEUTRAL_FALLBACK_CURRENCY,
  currencyResolved: false,
  // No fallback guess here either -- an empty profile (fetch failed) means
  // print/taxLabels.ts's getTaxProfile() falls through to its own generic
  // profile, same as any other unresolved country.
  country: null,
};

// Module-level cache: every print button on every page would otherwise hit
// GET /profile/me independently and redundantly on every single print click
// (buildPrintSnapshot() runs synchronously per click). This company profile
// doesn't change mid-session, so fetch it once per page load and let every
// caller share the same in-flight/resolved promise.
let cachedProfilePromise: Promise<PrintCompanyProfile> | null = null;

/** Exported (not just used internally by createBasePrintSnapshot) so call
 * sites that need company info without a full document-print snapshot —
 * e.g. Purchase's barcode-label builder, which needs companyName/
 * companyLocalName per label but isn't building an invoice-shaped
 * snapshot — can grab it directly, sharing the same cached promise. */
export function fetchCompanyProfile(): Promise<PrintCompanyProfile> {
  if (!cachedProfilePromise) {
    // Kept for offline work: the POS bills and prints in the company's own currency without the server too.
    cachedProfilePromise = withOfflineCopy("profile", () => getMyProfile())
      .then((res) => {
        const data = res.data || {};
        return {
          companyName: data.company_name || "",
          companyLocalName: data.company_local_name || "",
          // Backend returns both `address` and `company_address` for
          // historical reasons (see profileRouteHandler.get_my_profile) —
          // prefer company_address, fall back to address.
          companyAddress: data.company_address || data.address || "",
          companyPhone: data.phone || "",
          trn: data.tax_number || "",
          // Backend already resolves this (explicit override, else
          // country-derived); only reached if the backend somehow still
          // returns nothing, so fall back neutral rather than to "AED".
          currencySymbol: data.currency_symbol || NEUTRAL_FALLBACK_CURRENCY,
          currencyResolved: Boolean(data.currency_symbol),
          country: data.country || null,
        };
      })
      .catch(() => {
        // Don't let a profile-fetch failure poison the cache for the rest
        // of the session — a later successful print should be able to
        // retry rather than being stuck with a permanently-empty profile.
        cachedProfilePromise = null;
        return emptyProfile;
      });
  }

  return cachedProfilePromise;
}

/**
 * Shared helper for document create/POS forms that need the tenant's own
 * currency to seed a new document's `currency` field (Invoice, Quotation,
 * Sales Order, Delivery Note, Proforma Invoice, Purchase, Purchase Order,
 * KOT/POS) instead of each page independently calling fetchCompanyProfile()
 * and destructuring `.currencySymbol`. Shares the same module-level cached
 * promise as fetchCompanyProfile(), so calling this from several pages/
 * components costs one network request total, not one per caller.
 *
 * The backend remains the source of truth and safety net (see
 * utils.countryConfig.resolve_tenant_currency) -- this is only for getting
 * the right value into the request payload in the first place, same as any
 * other pre-filled form field.
 */
export async function getTenantCurrency(): Promise<string> {
  const profile = await fetchCompanyProfile();
  return profile.currencySymbol;
}

/**
 * React hook for components that render company info directly (headers,
 * settings pages). For print snapshot builders, prefer awaiting
 * fetchCompanyProfile()/createBasePrintSnapshot() directly instead — a hook
 * re-render is the wrong shape for a one-shot value read at print-click time.
 */
export function usePrintCompanyProfile() {
  const [profile, setProfile] = useState<PrintCompanyProfile>(emptyProfile);

  useEffect(() => {
    let mounted = true;
    fetchCompanyProfile().then((result) => {
      if (mounted) setProfile(result);
    });
    return () => {
      mounted = false;
    };
  }, []);

  return profile;
}

export type BasePrintSnapshotParams = {
  documentTitle: string;
  invoiceNo: string;
  invoiceDate: string;
  dueDate?: string;
  branchId?: PrintBranch;
};

export type BasePrintSnapshot = PrintCompanyProfile & {
  documentTitle: string;
  invoiceNo: string;
  invoiceDate: string;
  dueDate: string;
  branchName: string;
  registeredOffice: string;
};

// Per-branch cache, same reasoning as the company profile cache above. "current" is not
// cached: the selected transaction branch can change during the session.
const branchHeaderCache = new Map<number, Promise<BranchPrintHeader | null>>();

function fetchBranchHeader(branch: PrintBranch): Promise<BranchPrintHeader | null> {
  if (branch == null) return Promise.resolve(null);
  const load = () => Promise.resolve()
    .then(() => getBranchPrintHeader(branch === "current" ? null : branch))
    .then((res) => res?.data?.data ?? null)
    .catch(() => null);   // header unavailable: print with the company letterhead, never block printing
  if (branch === "current") return load();
  let cached = branchHeaderCache.get(branch);
  if (!cached) {
    cached = load().then((header) => {
      if (!header) branchHeaderCache.delete(branch);   // retry later instead of caching a failure
      return header;
    });
    branchHeaderCache.set(branch, cached);
  }
  return cached;
}

/** Standard ERP letterhead: the company stays the legal seller (name), contact details and tax
 *  number come from the issuing branch, each field falling back to the company value when blank. */
export function applyBranchHeader(profile: PrintCompanyProfile, header: BranchPrintHeader | null) {
  const same = (a: string, b: string) => a.replace(/\s+/g, " ").trim().toLowerCase() === b.replace(/\s+/g, " ").trim().toLowerCase();
  return {
    ...profile,
    // Companies Act s.12(3)(c): the registered office must appear on every invoice. When the
    // header shows a different branch address, the company address is printed as a footer line.
    registeredOffice: header?.address && profile.companyAddress && !same(header.address, profile.companyAddress)
      ? profile.companyAddress : "",
    companyAddress: header?.address || profile.companyAddress,
    companyPhone: header?.phone || profile.companyPhone,
    trn: header?.tax_number || profile.trn,
    branchName: header?.name || "",
  };
}

/** The calendar day printed on a document: a saved timestamp ("2026-12-09T00:00:00Z") prints as its day, never raw. */
export function printDay(value?: string | null): string {
  const text = String(value ?? "");
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : text;
}

/**
 * Fields common to every printable document type (company letterhead +
 * document identity). Deliberately does NOT know about customer/supplier
 * fields, items, or totals — those differ in shape and semantics between
 * sales-side and purchase-side documents, so each page's buildPrintSnapshot
 * spreads this in and adds its own party-specific fields on top rather than
 * this function trying to guess which kind of document it's building.
 */
export async function createBasePrintSnapshot(
  params: BasePrintSnapshotParams,
): Promise<BasePrintSnapshot> {
  const [profile, header] = await Promise.all([fetchCompanyProfile(), fetchBranchHeader(params.branchId)]);

  return {
    ...applyBranchHeader(profile, header),
    documentTitle: params.documentTitle,
    invoiceNo: params.invoiceNo,
    invoiceDate: printDay(params.invoiceDate),
    dueDate: printDay(params.dueDate) || printDay(params.invoiceDate),
  };
}
