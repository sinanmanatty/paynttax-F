import { describe, expect, it } from "vitest";
import { EMAIL_INVALID, EMAIL_REQUIRED, PHONE_INVALID, emailError, phoneError } from "./contactValidation";
import { apiFieldErrors } from "./apiError";

describe("Super Admin email rule", () => {
  it.each(["", "   ", null, undefined])("requires a value (%j)", (value) => {
    expect(emailError(value)).toBe(EMAIL_REQUIRED);
  });
  it.each(["not-an-email", "a@b", "name@", "@example.com", "spaces in@example.com"])("rejects %j", (value) => {
    expect(emailError(value)).toBe(EMAIL_INVALID);
  });
  it.each(["name@example.com", " First.Last+tag@Company.co.in "])("accepts %j", (value) => {
    expect(emailError(value)).toBe("");
  });
});

describe("Super Admin phone rule", () => {
  it.each(["abc-phone", "12345", "+91 abc 43210", "++919876543210", "9".repeat(25)])("rejects %j", (value) => {
    expect(phoneError(value)).toBe(PHONE_INVALID);
  });
  it.each(["", "  ", null, "9876543210", "+91 98765 43210", "+971-50-000-0000"])("accepts %j", (value) => {
    expect(phoneError(value)).toBe("");
  });
});

describe("apiFieldErrors", () => {
  const error = (detail: unknown) => ({ response: { status: 422, data: { detail } } });

  it("maps FastAPI items to their field", () => {
    expect(
      apiFieldErrors(error([
        { loc: ["body", "email"], msg: "Value error, Enter a valid email address" },
        { loc: ["body", "phone"], msg: "Bad phone" },
        { loc: ["body", "email"], msg: "second message is ignored" },
      ])),
    ).toEqual({ email: "Enter a valid email address", phone: "Bad phone" });
  });

  it("is empty for a string detail, a body-level item or no response", () => {
    expect(apiFieldErrors(error("Something failed"))).toEqual({});
    expect(apiFieldErrors(error([{ loc: ["body"], msg: "Field required" }]))).toEqual({});
    expect(apiFieldErrors(error([{ loc: ["query", "page"], msg: "Input should be a valid integer" }]))).toEqual({});
    expect(apiFieldErrors(new Error("offline"))).toEqual({});
  });
});
