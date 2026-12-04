import { describe, expect, it } from "vitest";
import { apiErrorMessage } from "./apiError";

const httpError = (status: number, data: unknown) => ({
  isAxiosError: true,
  message: `Request failed with status code ${status}`,
  response: { status, data },
});
const FALLBACK = "Could not load.";

describe("apiErrorMessage", () => {
  it("uses a string detail", () => {
    expect(apiErrorMessage(httpError(422, { detail: "Email is required" }), FALLBACK)).toBe("Email is required");
  });

  it("joins a FastAPI 422 validation list, with the field and without 'Value error,'", () => {
    const error = httpError(422, {
      detail: [
        { loc: ["body", "email"], msg: "Value error, enter a valid email address", type: "value_error" },
        { loc: ["body", "phone"], msg: "String should have at most 30 characters" },
        "Plain text item",
        { loc: ["body"], msg: { nested: "not text" } },
        null,
      ],
    });
    expect(apiErrorMessage(error, FALLBACK)).toBe(
      "email: enter a valid email address; phone: String should have at most 30 characters; Plain text item",
    );
  });

  it.each([
    [{ message: "Company is suspended" }, "Company is suspended"],
    [{ msg: "Plan not found" }, "Plan not found"],
    [{ detail: "Nested detail" }, "Nested detail"],
    [{ error: "Locked" }, "Locked"],
    [{ detail: [{ loc: ["body", "name"], msg: "Field required" }] }, "name: Field required"],
    [{ email: "Already used", phone: ["Too long", "Digits only"] }, "email: Already used; phone: Too long, Digits only"],
  ])("reads an object detail %j", (detail, expected) => {
    expect(apiErrorMessage(httpError(422, { detail }), FALLBACK)).toBe(expected);
  });

  it("always returns a string, never the object itself", () => {
    const message = apiErrorMessage(httpError(422, { detail: { code: 7, flags: [1, 2] } }), FALLBACK);
    expect(typeof message).toBe("string");
    expect(message).toBe(FALLBACK);
  });

  it("uses a top-level message when there is no detail", () => {
    expect(apiErrorMessage(httpError(400, { message: "Bad request body" }), FALLBACK)).toBe("Bad request body");
  });

  it("uses a short plain-text body but not an HTML error page", () => {
    expect(apiErrorMessage(httpError(502, "Upstream unavailable"), FALLBACK)).toBe("Upstream unavailable");
    expect(apiErrorMessage(httpError(502, "<html><body>Bad Gateway</body></html>"), FALLBACK)).toBe(FALLBACK);
  });

  it("shows the fallback, not 'Request failed with status code', when the server gives no reason", () => {
    expect(apiErrorMessage(httpError(500, {}), FALLBACK)).toBe(FALLBACK);
    expect(apiErrorMessage(httpError(500, null), FALLBACK)).toBe(FALLBACK);
  });

  it("explains a request that never reached the server", () => {
    expect(apiErrorMessage({ isAxiosError: true, code: "ERR_NETWORK", message: "Network Error" }, FALLBACK)).toBe(
      "Cannot reach the server. Check your connection and try again.",
    );
    expect(apiErrorMessage({ isAxiosError: true, code: "ECONNABORTED", message: "timeout" }, FALLBACK)).toBe(
      "The server took too long to answer. Please try again.",
    );
  });

  it("keeps the message of an error thrown in the page itself", () => {
    expect(apiErrorMessage(new Error("Select a branch first"), FALLBACK)).toBe("Select a branch first");
    expect(apiErrorMessage(undefined, FALLBACK)).toBe(FALLBACK);
    expect(apiErrorMessage("oops", FALLBACK)).toBe(FALLBACK);
  });
});
