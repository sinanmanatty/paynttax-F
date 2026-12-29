import { describe, expect, it } from "vitest";
import { apiErrorMessage, stripServerErrorCode } from "./apiError";

const failure = (detail: unknown) => ({ response: { status: 409, data: { detail } } });

describe("stripServerErrorCode", () => {
  it("moves the rule code out of the message", () => {
    const error = failure("PURCHASE_PO_QTY_EXCEEDED: Milk: 5 is more than the 4 still to receive.");
    stripServerErrorCode(error);
    expect(error.response.data).toEqual({
      detail: "Milk: 5 is more than the 4 still to receive.",
      error_code: "PURCHASE_PO_QTY_EXCEEDED",
    });
    expect(apiErrorMessage(error, "x")).toBe("Milk: 5 is more than the 4 still to receive.");
  });

  it("leaves words without an underscore, objects and plain messages alone", () => {
    for (const detail of ["GST: invalid number", "Customer not found", { code: "V2_ACTIVATION_NOT_AVAILABLE" }]) {
      const error = failure(detail);
      stripServerErrorCode(error);
      expect(error.response.data.detail).toEqual(detail);
      expect((error.response.data as { error_code?: string }).error_code).toBeUndefined();
    }
  });

  it("keeps the rest of a below-minimum message that screens look for", () => {
    const error = failure("PRICE_BELOW_MINIMUM: Biscuit is below the minimum price.");
    stripServerErrorCode(error);
    expect(String(error.response.data.detail).includes("below the minimum")).toBe(true);
  });
});
