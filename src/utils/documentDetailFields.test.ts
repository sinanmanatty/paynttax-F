import { describe, expect, it } from "vitest";
import {
  DELIVERY_NOTE_DETAIL_KEYS,
  QUOTATION_DETAIL_KEYS,
  detailFormValues,
  detailPayload,
} from "./documentDetailFields";

describe("document detail fields", () => {
  it("turns saved details into form text, missing ones into empty boxes", () => {
    expect(detailFormValues({ valid_until: "2027-01-15", reference_no: null }, QUOTATION_DETAIL_KEYS)).toEqual({
      valid_until: "2027-01-15",
      reference_no: "",
      terms: "",
    });
  });

  it("sends every key, trimmed, so a cleared box clears the saved value", () => {
    expect(detailPayload({ vehicle_no: " KL-10-AB-1234 ", lr_no: undefined }, DELIVERY_NOTE_DETAIL_KEYS)).toEqual({
      vehicle_no: "KL-10-AB-1234",
      transporter: "",
      lr_no: "",
      eway_bill_no: "",
      delivery_address: "",
    });
  });
});
