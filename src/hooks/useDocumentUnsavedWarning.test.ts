import { describe, expect, it } from "vitest";
import { hasMeaningfulDocumentValue } from "./useDocumentUnsavedWarning";

describe("hasMeaningfulDocumentValue", () => {
  it("ignores employee and stock location that are pre-filled from the saved preference", () => {
    expect(
      hasMeaningfulDocumentValue({
        employee_id: "3",
        employee_name: "admin1",
        stock_location_id: "9",
        stock_location_name: "IN Store",
      }),
    ).toBe(false);
  });

  it("still flags a value the user typed", () => {
    expect(hasMeaningfulDocumentValue({ employee_id: "3", reference_no: "GRN-1" })).toBe(true);
    expect(hasMeaningfulDocumentValue({ narration: "damaged in transit" })).toBe(true);
  });
});
