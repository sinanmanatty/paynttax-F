import { describe, expect, it, vi } from "vitest";

const country = vi.hoisted(() => ({ value: "India" as string | null }));
vi.mock("./tenant", () => ({ getTenantCountry: () => country.value }));

import { getTenantTaxProfile } from "./taxLabels";

describe("getTenantTaxProfile (country-aware Stock tax labels)", () => {
  it("uses GST for India, VAT for the UAE and a generic Tax label elsewhere", () => {
    country.value = "India";
    expect(getTenantTaxProfile().taxRateLabel).toBe("GST %");
    country.value = "United Arab Emirates";
    expect(getTenantTaxProfile().taxRateLabel).toBe("VAT %");
    expect(getTenantTaxProfile().taxLabel).toBe("VAT");
    country.value = "Germany";
    expect(getTenantTaxProfile().taxRateLabel).toBe("Tax %");
    country.value = null;
    expect(getTenantTaxProfile().taxLabel).toBe("Tax");
  });
});
