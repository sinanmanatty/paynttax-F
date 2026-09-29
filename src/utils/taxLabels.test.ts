// Print-terminology resolver tests (task: "TEMPLATE TEST MATRIX" -- section
// 4 of the tax-localization hardening pass). Covers the three supported
// tax profiles plus the print-time resolution order, and specifically
// exercises switching India -> UAE -> generic within a single process/test
// file to catch any accidental module-level/mutable state in the resolver
// (getTaxProfile/resolvePrintTaxProfile are meant to be pure functions of
// their arguments -- see utils/taxLabels.ts's own comments).
import { describe, expect, it } from "vitest";
import { getTaxProfile, resolvePrintTaxProfile } from "./taxLabels";

describe("getTaxProfile", () => {
  it("resolves India terminology", () => {
    const p = getTaxProfile("India");
    expect(p.key).toBe("india");
    expect(p.registrationLabel).toBe("GSTIN");
    expect(p.taxRateLabel).toBe("GST %");
    expect(p.taxAmountLabel).toBe("GST Amount");
    expect(p.taxableAmountLabel).toBe("Taxable Amount");
  });

  it("resolves UAE terminology", () => {
    const p = getTaxProfile("United Arab Emirates");
    expect(p.key).toBe("uae");
    expect(p.registrationLabel).toBe("TRN");
    expect(p.taxRateLabel).toBe("VAT %");
    expect(p.taxAmountLabel).toBe("VAT Amount");
    expect(p.taxableAmountLabel).toBe("Total Before VAT");
  });

  it("resolves UAE terminology from an alias", () => {
    expect(getTaxProfile("UAE").key).toBe("uae");
    expect(getTaxProfile("uae").key).toBe("uae");
    expect(getTaxProfile("Emirates").key).toBe("uae");
  });

  it("falls back to the generic profile for any other/unknown country", () => {
    for (const country of ["Saudi Arabia", "Qatar", "Atlantis", "", null, undefined]) {
      const p = getTaxProfile(country as string | null | undefined);
      expect(p.key).toBe("generic");
      expect(p.registrationLabel).toBe("Tax Registration No.");
      expect(p.taxRateLabel).toBe("Tax %");
      expect(p.taxAmountLabel).toBe("Tax Amount");
      expect(p.taxableAmountLabel).toBe("Taxable Amount");
    }
  });

  it("recognizes an already-resolved profile key directly (bypasses alias resolution)", () => {
    expect(getTaxProfile("india").key).toBe("india");
    expect(getTaxProfile("uae").key).toBe("uae");
    expect(getTaxProfile("generic").key).toBe("generic");
    // Case-insensitive, same as country-name matching.
    expect(getTaxProfile("INDIA").key).toBe("india");
    expect(getTaxProfile("UAE").key).toBe("uae");
  });

  it("has no shared mutable state across repeated calls for different countries in one process", () => {
    // Same process, interleaved -- would catch a resolver that cached the
    // last-seen country instead of being a pure function of its argument.
    const sequence = ["India", "United Arab Emirates", "Atlantis", "India", "United Arab Emirates"];
    const results = sequence.map((c) => getTaxProfile(c).key);
    expect(results).toEqual(["india", "uae", "generic", "india", "uae"]);
  });
});

describe("resolvePrintTaxProfile (print resolution order)", () => {
  it("prefers the document's frozen tax_profile_key over its raw tax_country when both are present", () => {
    const p = resolvePrintTaxProfile({
      documentTaxProfileKey: "uae",
      documentTaxCountry: "India", // deliberately disagreeing, to prove precedence
      companySnapshotCountry: "India",
      currentCompanyCountry: "India",
      tenantCountry: "India",
    });
    expect(p.key).toBe("uae");
  });

  it("falls back to raw tax_country when no profile key was stamped (legacy row)", () => {
    const p = resolvePrintTaxProfile({
      documentTaxProfileKey: null,
      documentTaxCountry: "India",
      companySnapshotCountry: "United Arab Emirates",
    });
    expect(p.key).toBe("india");
  });

});

describe("resolvePrintTaxProfile (print resolution order)", () => {
  it("prefers the document's own immutable tax-country snapshot over everything else", () => {
    const p = resolvePrintTaxProfile({
      documentTaxCountry: "India",
      companySnapshotCountry: "United Arab Emirates",
      currentCompanyCountry: "United Arab Emirates",
      tenantCountry: "United Arab Emirates",
    });
    expect(p.key).toBe("india");
  });

  it("India invoice reprinted while the current tenant/company country is UAE still renders GST (not VAT)", () => {
    const p = resolvePrintTaxProfile({
      documentTaxCountry: "India",
      companySnapshotCountry: "United Arab Emirates",
      currentCompanyCountry: "United Arab Emirates",
      tenantCountry: "United Arab Emirates",
    });
    expect(p.key).toBe("india");
    expect(p.taxAmountLabel).toBe("GST Amount");
  });

  it("UAE invoice reprinted while the current tenant/company country is India still renders VAT (not GST)", () => {
    const p = resolvePrintTaxProfile({
      documentTaxCountry: "United Arab Emirates",
      companySnapshotCountry: "India",
      currentCompanyCountry: "India",
      tenantCountry: "India",
    });
    expect(p.key).toBe("uae");
    expect(p.taxAmountLabel).toBe("VAT Amount");
  });

  it("falls back to the company snapshot country when the document has none (draft / legacy row)", () => {
    const p = resolvePrintTaxProfile({
      documentTaxCountry: null,
      companySnapshotCountry: "United Arab Emirates",
      currentCompanyCountry: "India",
      tenantCountry: "India",
    });
    expect(p.key).toBe("uae");
  });

  it("falls back to the current company country when no snapshot is available", () => {
    const p = resolvePrintTaxProfile({
      documentTaxCountry: null,
      companySnapshotCountry: null,
      currentCompanyCountry: "India",
      tenantCountry: "United Arab Emirates",
    });
    expect(p.key).toBe("india");
  });

  it("uses localStorage tenant context only as the last resort before generic", () => {
    const p = resolvePrintTaxProfile({
      documentTaxCountry: null,
      companySnapshotCountry: null,
      currentCompanyCountry: null,
      tenantCountry: "United Arab Emirates",
    });
    expect(p.key).toBe("uae");
  });

  it("falls back to generic when every source is missing", () => {
    const p = resolvePrintTaxProfile({});
    expect(p.key).toBe("generic");
  });
});
