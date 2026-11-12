import { describe, expect, it, vi } from "vitest";

vi.mock("../services/profileService", () => ({ getMyProfile: vi.fn(), getBranchPrintHeader: vi.fn() }));

import { applyBranchHeader, type PrintCompanyProfile } from "./printCompanyProfile";
import { printBranchOf } from "./printBranch";

const company: PrintCompanyProfile = {
  companyName: "Paynttax Pvt Ltd", companyLocalName: "", companyAddress: "Kannur, Kerala",
  companyPhone: "100", trn: "32COMPANY0000A1Z9", currencySymbol: "INR", currencyResolved: true, country: "India",
};
const branch = { id: 2, name: "Head Office", address: "NH, Taliparamba", phone: "200", email: "", tax_number: "32BRANCH000A1Z5" };

describe("branch letterhead on prints", () => {
  it("keeps the company name, uses branch contact details and tax number, and adds the registered office", () => {
    const out = applyBranchHeader(company, branch);
    expect(out.companyName).toBe("Paynttax Pvt Ltd");
    expect([out.companyAddress, out.companyPhone, out.trn]).toEqual(["NH, Taliparamba", "200", "32BRANCH000A1Z5"]);
    expect(out.registeredOffice).toBe("Kannur, Kerala");
    expect(out.branchName).toBe("Head Office");
  });

  it("falls back to company values per blank field and omits the footer when addresses match or no branch", () => {
    const blank = applyBranchHeader(company, { ...branch, address: "", phone: "", tax_number: "" });
    expect([blank.companyAddress, blank.companyPhone, blank.trn, blank.registeredOffice])
      .toEqual(["Kannur, Kerala", "100", "32COMPANY0000A1Z9", ""]);
    expect(applyBranchHeader(company, { ...branch, address: " kannur,  KERALA " }).registeredOffice).toBe("");
    expect(applyBranchHeader(company, null)).toMatchObject({ companyAddress: "Kannur, Kerala", registeredOffice: "" });
  });

  it("picks the document's own branch, company letterhead for pre-branch documents, current branch for drafts", () => {
    expect(printBranchOf({ id: 5, branch_id: 2 })).toBe(2);
    expect(printBranchOf({ id: 5, branch_id: null }, null)).toBeNull();
    expect(printBranchOf({ id: 5 })).toBeNull();
    expect(printBranchOf({ invoice_no: "" })).toBe("current");
    expect(printBranchOf(null)).toBe("current");
  });
});
