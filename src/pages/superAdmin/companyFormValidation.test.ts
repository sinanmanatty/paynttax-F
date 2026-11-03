import { describe, expect, it } from "vitest";
import { companyApiError, validateCompanyForm } from "./companyFormValidation";

const today = new Date(2026, 9, 29);
const valid = () => ({
  companyName: "Example Company",
  adminName: "Company Admin",
  username: "companyadmin",
  email: "company@example.com",
  phone: "1234567890",
  selectedRoles: ["ITEM"],
  allowedUsers: "1",
  allowedBranches: "1",
  expiryDate: "2026-10-29",
  password: "long-enough-password",
});

describe("company form validation", () => {
  it("accepts valid first-company input", () => {
    expect(validateCompanyForm(valid(), "create", today)).toBeNull();
  });

  it("keeps existing edit validation for already expired accounts", () => {
    expect(validateCompanyForm({ ...valid(), expiryDate: "2026-10-28", password: "" }, "edit", today)).toBeNull();
  });

  it.each([
    ["companyName", "   ", "Company name is required."],
    ["adminName", "", "Company Admin is required."],
    ["username", "  ", "Username is required."],
    ["allowedUsers", "0", "Allowed users must be a positive whole number."],
    ["allowedBranches", "1.5", "Allowed branches must be a positive whole number."],
    ["expiryDate", "2026-10-28", "Expiry date cannot be in the past."],
    ["expiryDate", "2026-02-30", "Enter a valid expiry date."],
    ["password", "short", "Password must contain at least 12 characters."],
  ])("rejects invalid %s before submission", (field, value, message) => {
    expect(validateCompanyForm({ ...valid(), [field]: value }, "create", today)).toBe(message);
  });

  it("rejects passwords beyond bcrypt's byte limit", () => {
    expect(validateCompanyForm({ ...valid(), password: "é".repeat(40) }, "create", today))
      .toBe("Password exceeds bcrypt's 72-byte limit.");
  });

  it("shows backend field errors as text", () => {
    expect(companyApiError([{ loc: ["body", "company_name"], msg: "Required name must not be blank" }]))
      .toBe("company name: Required name must not be blank");
  });
});
