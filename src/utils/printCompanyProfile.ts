import { useEffect, useState } from "react";
import { getMyProfile } from "../services/profileService";
import { NEUTRAL_FALLBACK_CURRENCY } from "./currencyFromCountry";

export type PrintCompanyProfile = {
  companyName: string;
  companyLocalName: string;
  companyAddress: string;
  companyPhone: string;
  trn: string;
  currencySymbol: string;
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
    cachedProfilePromise = getMyProfile()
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
};

export type BasePrintSnapshot = PrintCompanyProfile & {
  documentTitle: string;
  invoiceNo: string;
  invoiceDate: string;
  dueDate: string;
};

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
  const profile = await fetchCompanyProfile();

  return {
    ...profile,
    documentTitle: params.documentTitle,
    invoiceNo: params.invoiceNo,
    invoiceDate: params.invoiceDate,
    dueDate: params.dueDate || params.invoiceDate,
  };
}
