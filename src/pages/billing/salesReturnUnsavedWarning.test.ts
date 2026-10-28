import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { hasMeaningfulDocumentValue } from "../../hooks/useDocumentUnsavedWarning";

// Must mirror the defaultValues passed by SalesReturnPage to useDocumentUnsavedWarning.
const SALES_RETURN_DEFAULTS = { refund_method: "CREDIT_NOTE" };
const INITIAL_FORM_STATE = { refund_method: "CREDIT_NOTE" };

describe("Sales Return unsaved-changes detection", () => {
  it("page passes refund_method CREDIT_NOTE as a default to useDocumentUnsavedWarning", () => {
    const src = readFileSync(resolve(__dirname, "salesReturnPage.tsx"), "utf-8");
    const call = src.slice(src.indexOf("useDocumentUnsavedWarning({"));
    const block = call.slice(0, call.indexOf("});"));
    expect(block).toMatch(/defaultValues:\s*\{\s*refund_method:\s*"CREDIT_NOTE"\s*\}/);
  });

  it("untouched form with default refund method is not dirty", () => {
    expect(hasMeaningfulDocumentValue(INITIAL_FORM_STATE, SALES_RETURN_DEFAULTS)).toBe(false);
  });

  it("without defaults the initial refund method would be a false positive", () => {
    expect(hasMeaningfulDocumentValue(INITIAL_FORM_STATE)).toBe(true);
  });

  it("changed refund method is dirty", () => {
    expect(
      hasMeaningfulDocumentValue({ refund_method: "CASH" }, SALES_RETURN_DEFAULTS),
    ).toBe(true);
  });

  it("selected customer is dirty", () => {
    expect(
      hasMeaningfulDocumentValue(
        { refund_method: "CREDIT_NOTE", customer_id: "c-1", customer_name: "Acme" },
        SALES_RETURN_DEFAULTS,
      ),
    ).toBe(true);
  });

  it("other meaningful field is dirty", () => {
    expect(
      hasMeaningfulDocumentValue({ refund_method: "CREDIT_NOTE", notes: "damaged" }, SALES_RETURN_DEFAULTS),
    ).toBe(true);
  });

  it("reverting refund method and clearing fields is not dirty", () => {
    const reverted = { refund_method: "CREDIT_NOTE", customer_id: "", customer_name: "", notes: "  " };
    expect(hasMeaningfulDocumentValue(reverted, SALES_RETURN_DEFAULTS)).toBe(false);
  });

  it("generated return_no alone is not dirty", () => {
    expect(
      hasMeaningfulDocumentValue({ refund_method: "CREDIT_NOTE", return_no: "RET-0007" }, SALES_RETURN_DEFAULTS),
    ).toBe(false);
  });
});
