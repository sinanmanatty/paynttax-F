import { describe, expect, it } from "vitest";
import {
  saveErrorMessage,
  serialLineError,
  serialLocationError,
  serialPayloadFields,
  serialResetForEffect,
  serialResetForLocationChange,
  serialResetForProduct,
  type SerialFields,
} from "./stockAdjustmentSerial";

const row = (over: Partial<SerialFields & { product_name: string }> = {}) => ({
  tracking_mode: "serial",
  effect: "in" as "in" | "out",
  qty: "2",
  units: [],
  unit_ids: [],
  product_name: "Phone",
  ...over,
});

describe("stock adjustment serial/IMEI payload", () => {
  it("1. normal quantity product: no extra fields, no serial validation", () => {
    const r = row({ tracking_mode: "quantity", qty: "5" });
    expect(serialPayloadFields(r)).toEqual({});
    expect(serialLineError(r)).toBeNull();
    expect(serialPayloadFields(row({ tracking_mode: "quantity", effect: "out", unit_ids: [9] }))).toEqual({});
  });

  it("2. serial Stock In with 2 entered units sends units, never unit_ids", () => {
    const r = row({ units: [{ serial_number: " SN-1 " }, { serial_number: "SN-2" }] });
    expect(serialLineError(r)).toBeNull();
    const p = serialPayloadFields(r);
    expect(p).toEqual({ units: [{ serial_number: "SN-1" }, { serial_number: "SN-2" }] });
    expect("unit_ids" in p).toBe(false);
  });

  it("3. serial Stock In count mismatch blocks save", () => {
    expect(serialLineError(row({ units: [{ serial_number: "SN-1" }] }))).toBe(
      "Phone: enter 2 serial number unit(s) for quantity 2 (1 entered).",
    );
    expect(serialLineError(row({ units: [] }))).toMatch(/enter 2 .* \(0 entered\)/);
  });

  it("4. serial Stock Out with 2 selected units sends unit_ids, never units", () => {
    const r = row({ effect: "out", unit_ids: [11, 12] });
    expect(serialLineError(r)).toBeNull();
    const p = serialPayloadFields(r);
    expect(p).toEqual({ unit_ids: [11, 12] });
    expect("units" in p).toBe(false);
  });

  it("5. serial Stock Out count mismatch (and fractional qty) blocks save", () => {
    expect(serialLineError(row({ effect: "out", unit_ids: [11] }))).toBe(
      "Phone: select 2 available unit(s) for quantity 2 (1 selected).",
    );
    expect(serialLineError(row({ effect: "out", qty: "1.5", unit_ids: [1] }))).toMatch(/whole number/);
  });

  it("6. selecting another product clears serial state and adopts its tracking mode", () => {
    expect(serialResetForProduct({ tracking_mode: "imei" })).toEqual({ tracking_mode: "imei", units: [], unit_ids: [] });
    expect(serialResetForProduct({ tracking_mode: null })).toEqual({ tracking_mode: "quantity", units: [], unit_ids: [] });
    expect(serialResetForProduct(null)).toEqual({ tracking_mode: "quantity", units: [], unit_ids: [] });
  });

  it("7. Stock In -> Stock Out clears entered units", () => {
    expect(serialResetForEffect({ effect: "in" }, "out")).toEqual({ units: [], unit_ids: [] });
  });

  it("8. Stock Out -> Stock In clears selected unit_ids; same direction keeps state", () => {
    expect(serialResetForEffect({ effect: "out" }, "in")).toEqual({ units: [], unit_ids: [] });
    expect(serialResetForEffect({ effect: "out" }, "out")).toEqual({});
  });

  it("9. IMEI Stock In keeps the Purchase imei1/imei2 structure", () => {
    const r = row({
      tracking_mode: "imei",
      units: [{ imei1: "111111111111111", imei2: "222222222222222" }, { imei1: "333333333333333", imei2: "" }],
    });
    expect(serialLineError(r)).toBeNull();
    expect(serialPayloadFields(r)).toEqual({
      units: [{ imei1: "111111111111111", imei2: "222222222222222" }, { imei1: "333333333333333" }],
    });
    expect(serialLineError({ ...r, units: [] })).toMatch(/enter 2 IMEI unit/);
  });

  it("10. backend 400/409 detail is surfaced as-is", () => {
    expect(saveErrorMessage({ response: { status: 409, data: { detail: "Phone: unit 7 is sold, only available units can be adjusted out." } } }))
      .toBe("Phone: unit 7 is sold, only available units can be adjusted out.");
    expect(saveErrorMessage({ response: { status: 400, data: { detail: "Already in use for this account: SN-1" } } }))
      .toBe("Already in use for this account: SN-1");
    expect(saveErrorMessage(new Error("network"))).toBe("Failed to record adjustment");
  });

  it("11. tracked IN/OUT require a real location before exact-unit work", () => {
    expect(serialLocationError(row(), null)).toMatch(/Select a stock location/);
    expect(serialLocationError(row({ effect: "out" }), "")).toMatch(/Select a stock location/);
    expect(serialLocationError(row(), 7)).toBeNull();
    expect(serialLocationError(row({ tracking_mode: "quantity" }), null)).toBeNull();
  });

  it("12. location changes clear tracked unit state only", () => {
    expect(serialResetForLocationChange(row({ units: [{ serial_number: "SN-1" }], unit_ids: [4] })))
      .toEqual({ units: [], unit_ids: [] });
    expect(serialResetForLocationChange(row({ tracking_mode: "quantity" }))).toEqual({});
  });
});
